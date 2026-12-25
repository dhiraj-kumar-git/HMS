from datetime import datetime, timedelta, timezone
import io
import logging
import mimetypes
import os
import uuid
import pandas as pd
from flask import Blueprint, request, jsonify, send_from_directory, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.routes import get_json_dict
import database
from database import get_doctors_name, generate_relation_id
from app.family_access import check_family_access
from app.s3_client import s3, BUCKET

logger = logging.getLogger(__name__)
patient_bp = Blueprint('patient', __name__)


# Protected route to add a patient (only accessible by receptionists)
@patient_bp.route('/api/register_patient', methods=['POST'])
@jwt_required()
def register_patient():
    claims = get_jwt()
    if claims.get("role") != "receptionist":
        return jsonify({"error": "Unauthorized access"}), 403

    data = get_json_dict()

    doctor_username = data.get("doctor_assigned")
    doctor_name = None
    if doctor_username:
        doctors_map = get_doctors_name()
        doctor_name = doctors_map.get(doctor_username, doctor_username)
        data["doctor_name"] = doctor_name

    name = data.get("name")
    date_of_birth = data.get("date_of_birth")
    gender = data.get("gender")
    contact_no = data.get("contact_no")
    email = data.get("email")
    address = data.get("address")
    doctor_assigned = data.get("doctor_assigned")
    patient_type = data.get("patient_type")
    institute_id = data.get("institute_id")
    if institute_id:
        institute_id = institute_id.upper()

    if patient_type == "Temporary" and not institute_id:
        # Generate a unique pseudo-ID for temporary guests using IST date
        ist_date = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).strftime('%d%m%Y')
        institute_id = f"TEMP-{ist_date}-{uuid.uuid4().hex[:6].upper()}"

    if patient_type == "Temporary":
        if not all([name, date_of_birth, gender, contact_no, email, institute_id]):
            return jsonify({"error": "Missing required fields for Temporary guest"}), 400
    else:
        if not all([name, date_of_birth, gender, contact_no, email, address, patient_type, institute_id]):
            return jsonify({"error": "Missing required fields"}), 400

    patient_data = {
        "institute_id": institute_id,
        "name": name,
        "date_of_birth": date_of_birth,
        "gender": gender,
        "contact_no": contact_no,
        "email": email,
        "address": address,
        "doctor_assigned": doctor_assigned,
        "doctor_name": doctor_name,
        "patient_type": patient_type,
        "workflow_status": "inactive",
        "bill_status": "none",
        "lab_status": "none",
        "lab_tests": [],
        "lab_results": []
    }

    appointment_time = data.get("appointment_time")
    force = data.get("force", False)

    if appointment_time and doctor_assigned:
        from app.routes.public_routes import validate_appointment_slot
        is_valid, error_response = validate_appointment_slot(institute_id, doctor_assigned, appointment_time, force, booked_by="receptionist")
        if not is_valid:
            return error_response

        # Register patient
        result_id = database.register_patient(patient_data)
        if result_id is None:
            return jsonify({"error": "Patient with this Institute ID already exists"}), 409
            
        # Get doctor name
        doctor = database.users.find_one({"username": doctor_assigned, "role": "doctor"})
        doctor_name = doctor.get("display_name") if doctor else doctor_assigned

        # Book appointment as confirmed immediately
        database.book_appointment(institute_id, doctor_assigned, doctor_name, appointment_time, status="confirmed", booked_by="receptionist")
        return jsonify({"message": "Patient registered and appointment confirmed successfully", "institute_id": result_id}), 201

    result_id = database.register_patient(patient_data)
    if result_id is None:
        return jsonify({"error": "Patient with this Institute ID already exists"}), 409
        
    return jsonify({"message": "Patient registered successfully", "institute_id": result_id}), 201

# Protected route to fetch patient details
@patient_bp.route('/api/get_patient/<institute_id>', methods=['GET'])
@jwt_required()
def get_patient(institute_id):
    claims = get_jwt()
    role = claims.get("role")
    if role not in ("doctor", "receptionist", "admin", "lab_staff", "medical_store"):
        return jsonify({"error": "Unauthorized"}), 403
    patient = database.get_patient_by_id(institute_id)
    if patient:
        if role == "doctor":
            username = get_jwt_identity()
            if "appointments" in patient:
                patient["appointments"] = [
                    v for v in patient["appointments"]
                    if v.get("doctor_username") == username
                ]
        elif role != "admin":
            database.strip_emr_fields(patient)
        return jsonify(patient), 200
    return jsonify({"error": "Patient not found"}), 404

# Get list of all patients (Admin only)
@patient_bp.route('/api/patients', methods=['GET'])
@jwt_required()
def get_patients():
    claims = get_jwt()
    if claims.get("role") not in ["admin", "receptionist"]:
        return jsonify({"error": "Unauthorized"}), 403

    try:
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 0))
    except ValueError:
        page = 1
        limit = 0
        
    skip = (page - 1) * limit if limit > 0 else 0
    patients_list = database.get_all_patients(skip, limit)
    if claims.get("role") == "receptionist":
        for p in patients_list:
            database.strip_emr_fields(p)
    return jsonify(patients_list), 200


@patient_bp.route('/api/doctor/all_patients', methods=['GET'])
@jwt_required()
def get_all_patients_for_doctor():
    claims = get_jwt()
    if claims.get("role") != "doctor":
        return jsonify({"error": "Unauthorized"}), 403

    username = get_jwt_identity()

    try:
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 0))
        days = int(request.args.get('days', 7))
    except ValueError:
        page = 1
        limit = 0
        days = 7
        
    skip = (page - 1) * limit if limit > 0 else 0
    
    # get doctor display name
    doctor_user = database.users.find_one({"username": username})
    doctor_display_name = doctor_user.get("display_name", username) if doctor_user else username

    all_patients = database.get_patient_history_for_doctor(username, doctor_display_name, skip, limit, days)
    return jsonify(all_patients), 200


@patient_bp.route('/api/doctor/search_past_patients', methods=['GET'])
@jwt_required()
def search_past_patients():
    claims = get_jwt()
    if claims.get("role") != "doctor":
        return jsonify({"error": "Unauthorized"}), 403

    username = get_jwt_identity()
    
    institute_id = request.args.get('institute_id', '').strip() or None
    last_visit_date = request.args.get('last_visit_date', '').strip() or None
    name = request.args.get('name', '').strip() or None

    if not institute_id and not last_visit_date and not name:
        return jsonify({"error": "Please provide at least one search criterion"}), 400

    doctor_user = database.users.find_one({"username": username})
    doctor_display_name = doctor_user.get("display_name", username) if doctor_user else username

    results = database.search_past_patients_for_doctor(
        doctor_username=username,
        doctor_display_name=doctor_display_name,
        institute_id=institute_id,
        last_visit_date=last_visit_date,
        name=name
    )
    return jsonify(results), 200

# Endpoint to get patients assigned to the doctor
@patient_bp.route('/api/doctor/patients', methods=['GET'])
@jwt_required()
def get_doctor_patients():
    claims = get_jwt()
    if claims.get("role") != "doctor":
        return jsonify({"error": "Unauthorized access"}), 403

    doctor_username = get_jwt_identity()
    patients_list = database.get_patients_by_doctor(doctor_username)
    return jsonify(patients_list), 200

# [NEW] Endpoint for doctor to overwrite all drafted consultation details at once
@patient_bp.route('/api/doctor/save_consultation_details/<visit_id>', methods=['PUT'])
@jwt_required()
def save_consultation_details_route(visit_id):
    claims = get_jwt()
    if claims.get("role") != "doctor":
        return jsonify({"error": "Unauthorized access"}), 403

    data = get_json_dict()
    doctor_username = get_jwt_identity()
    
    prescription_data = data.get("prescription_data", {})

    if database.update_consultation_details(visit_id, doctor_username, prescription_data):
        return jsonify({"message": "Consultation details saved successfully"}), 200
    return jsonify({"error": "Failed to save consultation details"}), 400


# Endpoint for doctor to confirm consultation details and update statuses
@patient_bp.route('/api/doctor/save_consultation/<visit_id>', methods=['POST'])
@jwt_required()
def save_consultation_route(visit_id):
    claims = get_jwt()
    if claims.get("role") != "doctor":
        return jsonify({"error": "Unauthorized access"}), 403

    data = get_json_dict()
    has_labs = data.get("has_labs", False)
    has_meds = data.get("has_meds", False)
    doctor_username = get_jwt_identity()

    # Move to 'consultation' status (patient stays in doctor list)
    if database.consultation_patient(visit_id, doctor_username, has_labs, has_meds):
        return jsonify({"message": "Consultation details saved"}), 200
    return jsonify({"error": "Failed to save consultation"}), 400

@patient_bp.route('/api/doctor/complete_consultation/<visit_id>', methods=['POST'])
@jwt_required()
def complete_consultation_route(visit_id):
    claims = get_jwt()
    if claims.get("role") != "doctor":
        return jsonify({"error": "Unauthorized access"}), 403

    doctor_username = get_jwt_identity()

    if database.complete_consultation(visit_id, doctor_username):
        return jsonify({"message": "Consultation marked as completed"}), 200
    return jsonify({"error": "Failed to complete consultation"}), 400

@patient_bp.route('/api/public/add_dependant', methods=['POST'])
def add_dependant_later():
    data = get_json_dict()
    psrn_id = data.get("psrn_id")
    dep = data.get("dependant")

    if not psrn_id or not dep:
        return jsonify({"error": "PSRN ID and dependant details are required"}), 400

    psrn_id = str(psrn_id).upper()  # Stored IDs are uppercase; family lookups match on that
    denied = check_family_access(psrn_id, manage=True)
    if denied:
        return denied

    # Find existing family to pass to generate_relation_id
    family = database.get_family_by_psrn(psrn_id)
    if not family:
        return jsonify({"error": "PSRN ID not found in records"}), 404

    dep_id = generate_relation_id(psrn_id, dep.get("relation", "Other"), family)

    primary_member = next((f for f in family if f.get("institute_id") == psrn_id), {})
    primary_email = primary_member.get("email")
    primary_contact = primary_member.get("contact_no")
    primary_address = primary_member.get("address")

    dep_data = {
        "name": dep.get("name"),
        "date_of_birth": dep.get("date_of_birth"),
        "gender": dep.get("gender"),
        "contact_no": dep.get("contact_no") or primary_contact,
        "institute_id": dep_id,
        "psrn_id": psrn_id,
        "relation": dep.get("relation"),
        "email": dep.get("email") or primary_email,
        "address": dep.get("address") or primary_address,
        "patient_type": "Dependant",
        "workflow_status": "inactive",
        "bill_status": "none",
        "lab_status": "none"
    }
    
    result_id = database.register_patient(dep_data)
    if result_id is None:
        return jsonify({"error": "Failed to add dependant. ID may already exist."}), 500

    return jsonify({"message": "Dependant added successfully", "institute_id": dep_id}), 201

@patient_bp.route('/api/family/<psrn_id>', methods=['GET'])
def get_family(psrn_id):
    denied = check_family_access(psrn_id)
    if denied:
        return denied
    family = database.get_family_by_psrn(psrn_id)
    if not family:
        return jsonify({"error": "No family found for this PSRN ID"}), 404
    for member in family:
        database.strip_emr_fields(member)
    return jsonify(family), 200

@patient_bp.route('/api/family/dependant/<institute_id>', methods=['PUT'])
def edit_dependant(institute_id):
    denied = check_family_access(database.get_dependant_psrn(institute_id), manage=True)
    if denied:
        return denied
    data = get_json_dict()
    if not database.update_dependant(institute_id, data):
        return jsonify({"error": "Failed to update dependant"}), 400
    return jsonify({"message": "Dependant updated successfully"}), 200

@patient_bp.route('/api/family/dependant/<institute_id>', methods=['DELETE'])
def remove_dependant(institute_id):
    denied = check_family_access(database.get_dependant_psrn(institute_id), manage=True)
    if denied:
        return denied
    if not database.delete_dependant(institute_id):
        return jsonify({"error": "Failed to delete dependant"}), 400
    return jsonify({"message": "Dependant deleted successfully"}), 200

@patient_bp.route('/api/admin/archive_patient/<institute_id>', methods=['PUT'])
@jwt_required()
def admin_archive_patient(institute_id):
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403
    
    if not database.archive_patient(institute_id):
        return jsonify({"error": "Patient not found"}), 404
        
    return jsonify({"message": "Patient archived successfully"}), 200


# ---- ADMIN BULK REGISTRATION ENDPOINTS ----

@patient_bp.route('/api/admin/bulk_register/template', methods=['GET'])
@jwt_required()
def download_bulk_template():
    """Serve the CSV template file for bulk student registration."""
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403
    return send_from_directory(
        directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data"),
        path="student_bulk_registration_template.xlsx",
        as_attachment=True,
        download_name="student_bulk_registration_template.xlsx"
    )


@patient_bp.route('/api/admin/bulk_register', methods=['POST'])
@jwt_required()
def bulk_register_patients_route():
    """
    Bulk-register students from a CSV file upload.
    Admin role only. Skips duplicates and reports row-level errors.
    """
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403

    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded. Form field must be named 'file'"}), 400

    file = request.files['file']
    if not (file.filename.lower().endswith('.csv') or file.filename.lower().endswith('.xlsx')):
        return jsonify({"error": "Only .csv or .xlsx files are accepted"}), 400

    # Enforce 5 MB cap
    file.seek(0, 2)
    file_size = file.tell()
    file.seek(0)
    if file_size > 5 * 1024 * 1024:
        return jsonify({"error": "File size exceeds the 5 MB limit"}), 400

    try:
        if file.filename.lower().endswith('.csv'):
            stream = io.StringIO(file.stream.read().decode("utf-8"))
            df = pd.read_csv(stream, comment='#', dtype=str, keep_default_na=False)
        else:
            df = pd.read_excel(file.stream, dtype=str, keep_default_na=False)
            
        df.columns = df.columns.str.strip().str.lower()
    except Exception as e:
        return jsonify({"error": f"Failed to parse file: {str(e)}"}), 400

    # Verify all required columns are present before touching the DB
    required_cols = {"institute_id", "name", "email", "date_of_birth", "gender", "contact_no", "patient_type", "address"}
    missing_cols = required_cols - set(df.columns)
    if missing_cols:
        return jsonify({"error": f"Missing required columns: {', '.join(sorted(missing_cols))}"}), 400

    rows = df.to_dict(orient="records")
    admin_username = get_jwt_identity()
    results = database.bulk_register_patients(rows, admin_username)
    results["total"] = len(rows)

    return jsonify(results), 200

@patient_bp.route('/api/admin/bulk_register_staff/template', methods=['GET'])
@jwt_required()
def download_bulk_staff_template():
    """Serve the CSV/Excel template file for bulk staff and dependant registration."""
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403
    return send_from_directory(
        directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data"),
        path="staff_bulk_registration_template.xlsx",
        as_attachment=True,
        download_name="staff_bulk_registration_template.xlsx"
    )

@patient_bp.route('/api/admin/bulk_register_staff', methods=['POST'])
@jwt_required()
def bulk_register_staff_route():
    """
    Bulk-register staff and dependants from an Excel/CSV file upload.
    Admin role only.
    """
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403

    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded. Form field must be named 'file'"}), 400

    file = request.files['file']
    if not (file.filename.lower().endswith('.csv') or file.filename.lower().endswith('.xlsx')):
        return jsonify({"error": "Only .csv or .xlsx files are accepted"}), 400

    # Enforce 5 MB cap
    file.seek(0, 2)
    file_size = file.tell()
    file.seek(0)
    if file_size > 5 * 1024 * 1024:
        return jsonify({"error": "File size exceeds the 5 MB limit"}), 400

    try:
        if file.filename.lower().endswith('.csv'):
            stream = io.StringIO(file.stream.read().decode("utf-8"))
            df = pd.read_csv(stream, comment='#', dtype=str, keep_default_na=False)
        else:
            df = pd.read_excel(file.stream, dtype=str, keep_default_na=False)
            
        df.columns = df.columns.str.strip().str.lower()
    except Exception as e:
        return jsonify({"error": f"Failed to parse file: {str(e)}"}), 400

    # Verify all required columns are present
    required_cols = {"primary_psrn_id", "name", "date_of_birth", "gender", "patient_type"}
    missing_cols = required_cols - set(df.columns)
    if missing_cols:
        return jsonify({"error": f"Missing required columns: {', '.join(sorted(missing_cols))}"}), 400

    # Fill NaNs with empty string for cleaner processing
    df.fillna("", inplace=True)
    rows = df.to_dict(orient="records")
    admin_username = get_jwt_identity()
    results = database.bulk_register_staff_and_dependants(rows, admin_username)
    results["total"] = len(rows)

    return jsonify(results), 200

S3_UPLOAD_ROLES = {"lab_staff", "admin"}


def _is_valid_report_key(key):
    """Ensure S3 keys stay inside the reports/ prefix without path traversal."""
    if not isinstance(key, str) or not key.startswith("reports/"):
        return False
    if "\\" in key or ".." in key.split("/"):
        return False
    return not any(ord(ch) < 32 for ch in key)


@patient_bp.route('/api/s3/upload-url', methods=['POST'])
@jwt_required()
def generate_upload_url():
    if get_jwt().get("role") not in S3_UPLOAD_ROLES:
        return jsonify({"error": "Unauthorized"}), 403

    data = get_json_dict()
    filename = os.path.basename(str(data.get("filename") or "")).strip()
    content_type = data.get("content_type")

    if not filename or not content_type:
        return jsonify({"error": "Missing fields"}), 400

    user = get_jwt_identity()
    key = f"reports/{user}/{uuid.uuid4()}_{filename}"

    try:
        proxy_url = f"{request.host_url.rstrip('/')}/api/s3/proxy-upload?key={key}"

        return jsonify({
            "upload_url": proxy_url,
            "key": key
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@patient_bp.route('/api/s3/proxy-upload', methods=['PUT'])
@jwt_required()
def proxy_upload():
    if get_jwt().get("role") not in S3_UPLOAD_ROLES:
        return jsonify({"error": "Unauthorized"}), 403

    key = request.args.get('key')
    if not key:
        return jsonify({"error": "Missing key"}), 400
    if not _is_valid_report_key(key):
        return jsonify({"error": "Invalid key"}), 400

    try:
        s3.put_object(
            Bucket=BUCKET,
            Key=key,
            Body=request.get_data()
        )
        return jsonify({"message": "File uploaded successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@patient_bp.route('/api/s3/save-metadata', methods=['POST'])
@jwt_required()
def save_s3_metadata():
    if get_jwt().get("role") not in S3_UPLOAD_ROLES:
        return jsonify({"error": "Unauthorized"}), 403

    data = get_json_dict()

    institute_id = data.get("instituteId")
    visit_id = data.get("visitId") or data.get("visit_id")
    key = data.get("key")
    filename = data.get("filename")
    test_name = data.get("testName")

    if not institute_id or not key or not filename:
        return jsonify({"error": "Missing fields"}), 400
    if not _is_valid_report_key(key):
        return jsonify({"error": "Invalid key"}), 400

    user = get_jwt_identity()

    report_data = {
        "test_name": test_name,
        "file_name": filename,
        "s3_key": key,
        "uploaded_by": user,
        "uploaded_at": datetime.now(timezone.utc)
    }

    try:
        if database.add_lab_report(institute_id, visit_id, report_data):
            return jsonify({"message": "Metadata saved"}), 200
        else:
            return jsonify({"error": "Patient not found"}), 404

    except Exception as e:
        return jsonify({"error": str(e)}), 500

S3_VIEW_ROLES = {"doctor", "lab_staff", "admin"}


@patient_bp.route('/api/s3/view-url', methods=['POST'])
@jwt_required()
def generate_view_url():
    if get_jwt().get("role") not in S3_VIEW_ROLES:
        return jsonify({"error": "Unauthorized"}), 403
    data = get_json_dict()
    key = data.get("s3_key")

    if not key:
        return jsonify({"error": "Missing key"}), 400
    if not _is_valid_report_key(key):
        return jsonify({"error": "Invalid key"}), 400

    try:
        proxy_url = f"{request.host_url.rstrip('/')}/api/s3/proxy-download?key={key}"
        return jsonify({"url": proxy_url})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@patient_bp.route('/api/s3/proxy-download', methods=['GET'])
@jwt_required()
def proxy_download():
    if get_jwt().get("role") not in S3_VIEW_ROLES:
        return jsonify({"error": "Unauthorized"}), 403
    key = request.args.get('key')
    if not key:
        return jsonify({"error": "Missing key"}), 400
    if not _is_valid_report_key(key):
        return jsonify({"error": "Invalid key"}), 400

    try:
        response_obj = s3.get_object(Bucket=BUCKET, Key=key)
        file_data = response_obj['Body'].read()
        mime_type, _ = mimetypes.guess_type(key)
        if not mime_type:
            mime_type = 'application/octet-stream'
        filename = key.split('/')[-1]
        response = send_file(
            io.BytesIO(file_data),
            mimetype=mime_type,
            as_attachment=False,
            download_name=filename
        )
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = "sandbox; default-src 'none'"
        return response
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@patient_bp.route('/api/receptionist/queue', methods=['GET'])
@jwt_required()
def get_receptionist_appointments():
    claims = get_jwt()
    if claims.get("role") not in ["receptionist", "admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    try:
        start_date = request.args.get("start_date")
        end_date = request.args.get("end_date")
        status_filter = request.args.get("status")
        
        queue = database.get_receptionist_queue(
            start_date=start_date,
            end_date=end_date,
            status_filter=status_filter
        )
        return jsonify(queue), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@patient_bp.route('/api/receptionist/appointment/<visit_id>/status', methods=['POST'])
@jwt_required()
def update_appointment_status_route(visit_id):
    claims = get_jwt()
    if claims.get("role") not in ["receptionist", "admin", "doctor"]:
        return jsonify({"error": "Unauthorized"}), 403

    data = get_json_dict()
    new_status = data.get("status")
    if not new_status:
        return jsonify({"error": "Status is required"}), 400

    try:
        visit = database.visits.find_one({"visit_id": visit_id})
        if not visit:
            return jsonify({"error": "Visit not found"}), 404

        old_status = visit.get("status")
        success = database.update_appointment_status(visit_id, new_status)

        email_error = None
        if success:
            if new_status == "confirmed" and old_status != "confirmed":
                try:
                    patient = database.patients.find_one({"institute_id": visit.get("institute_id")})
                    if patient and patient.get("email"):
                        recipient_email = patient["email"]
                        patient_name = patient.get("name", "Patient")
                        doctor_name = visit.get("doctor_name") or visit.get("doctor_username") or "Doctor"

                        raw_time = visit.get("time")
                        formatted_time = str(raw_time)
                        if isinstance(raw_time, datetime):
                            formatted_time = raw_time.strftime("%d-%b-%Y %I:%M %p")
                        elif isinstance(raw_time, str):
                            try:
                                dt = datetime.fromisoformat(raw_time.replace("Z", "+00:00"))
                                formatted_time = dt.strftime("%d-%b-%Y %I:%M %p")
                            except ValueError as exc:
                                logger.debug("Could not parse appointment time '%s': %s", raw_time, exc)

                        subject = "Appointment Confirmed - BITS Pilani Medical Center"
                        body = (
                            f"Dear {patient_name},\n\n"
                            f"Your appointment at BITS Pilani Medical Center has been confirmed.\n\n"
                            f"Details:\n"
                            f"Doctor: {doctor_name}\n"
                            f"Date & Time: {formatted_time}\n\n"
                            f"Please arrive on time and Check-in with the receptionist at the Medical Center.\n\n"
                            f"Regards,\n"
                            f"Medical Center\n"
                            f"BITS Pilani"
                        )
                        from app.routes.lab_routes import send_email
                        send_email(recipient_email, subject, body)
                    else:
                        email_error = "Patient email address is not available in system."
                except Exception as e:
                    email_error = str(e)

            return jsonify({"message": "Appointment status updated", "email_error": email_error}), 200
        return jsonify({"error": "Visit not found or no changes made"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@patient_bp.route('/api/receptionist/book-appointment', methods=['POST'])
@jwt_required()
def receptionist_book_appointment():
    claims = get_jwt()
    if claims.get("role") not in ["receptionist", "admin"]:
        return jsonify({"error": "Unauthorized"}), 403

    data = get_json_dict()
    institute_id = data.get("institute_id")
    doctor_username = data.get("doctor_username")
    appointment_time = data.get("time") 
    force = data.get("force", False)
    
    if not all([institute_id, doctor_username, appointment_time]):
        return jsonify({"error": "Missing required fields"}), 400
        
    try:
        from app.routes.public_routes import validate_appointment_slot
        
        patient = database.get_patient_by_id(institute_id)
        if not patient or patient.get("account_status") == "archived":
            return jsonify({"error": "This ID belongs to a former student/staff member and is no longer eligible for active appointments."}), 403
            
        is_valid, error_response = validate_appointment_slot(institute_id, doctor_username, appointment_time, force, booked_by="receptionist")
        if not is_valid:
            return error_response
            
        doctor = database.users.find_one({"username": doctor_username, "role": "doctor"})
        doctor_name = doctor.get("display_name") if doctor else doctor_username
        
        # Receptionist books directly to 'confirmed' status
        if database.book_appointment(institute_id, doctor_username, doctor_name, appointment_time, status="confirmed", booked_by="receptionist"):
            return jsonify({"message": "Appointment booked and confirmed successfully"}), 200
            
        return jsonify({"error": "Failed to book appointment"}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500
