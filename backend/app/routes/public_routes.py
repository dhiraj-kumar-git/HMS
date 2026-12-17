from flask import Blueprint, request, jsonify, send_from_directory, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt, verify_jwt_in_request
import database
import time
import random
import secrets
from app.routes.lab_routes import send_email

# The portal and the staff-registration screens accept exactly this many digits, so every OTP must have them.
OTP_LENGTH = 4
# OTPs run from 1000 to 9999 inclusive: always 4 digits, never starting with a zero.
OTP_MIN = 1000
OTP_MAX = 9999


def generate_otp():
    """A random OTP between OTP_MIN and OTP_MAX (1000-9999), from the secure generator."""
    return str(OTP_MIN + secrets.randbelow(OTP_MAX - OTP_MIN + 1))


def strip_public_patient_emr(patient):
    if not patient:
        return
    for k in ["prescriptions", "prescription_details", "remarks", "prescription_summary", 
              "prescription_remarks_summary", "lab_test_summary", "diagnosis_note", 
              "prescriptions_draft", "prescription_details_draft", "lab_tests_draft", 
              "remarks_draft", "emr_data", "prescription_image", "prescription_images"]:
        patient.pop(k, None)
    if "appointments" in patient:
        for appt in patient["appointments"]:
            for k in ["emr_data", "prescriptions", "prescription_details", "remarks", 
                      "prescription_summary", "prescription_remarks_summary", "lab_test_summary", 
                      "diagnosis_note", "prescriptions_draft", "prescription_details_draft", 
                      "lab_tests_draft", "remarks_draft", "prescription_image", "prescription_images"]:
                appt.pop(k, None)
import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.application import MIMEApplication
import uuid
from datetime import datetime
import pandas as pd
import json
from app.s3_client import s3, BUCKET
SMTP_SERVER = 'smtp.gmail.com'
SMTP_PORT = 587
EMAIL_ADDRESS = os.getenv('EMAIL_ADDRESS')
EMAIL_PASSWORD = os.getenv('EMAIL_PASSWORD')

public_bp = Blueprint('public', __name__)


# -------------------- Public Patient Portal Endpoints --------------------

@public_bp.route('/api/public/doctors', methods=['GET'])
def public_get_doctors():
    t0 = time.time()
    
    # 1. Check Cache
    if database.redis_client:
        cached_doctors = database.redis_client.get("public_doctors_list")
        if cached_doctors:
            ms = (time.time() - t0) * 1000
            print(f"[REDIS CACHE] /api/public/doctors served in {ms:.3f} ms", flush=True)
            return cached_doctors, 200, {'Content-Type': 'application/json'}

    # 2. Fetch natively if not cached or if redis is offline
    doctors = database.get_all_doctors()
    safe_docs = [{"username": d.get("username"), "display_name": d.get("display_name", d.get("username")), "department": d.get("department"), "schedule": d.get("schedule", [])} for d in doctors]
    
    # 3. Save into cache natively passing json string
    result_json = json.dumps(safe_docs)
    if database.redis_client:
        database.redis_client.setex("public_doctors_list", 43200, result_json)
        
    ms = (time.time() - t0) * 1000
    print(f"[MONGODB FETCH] /api/public/doctors served in {ms:.3f} ms", flush=True)
    return result_json, 200, {'Content-Type': 'application/json'}

@public_bp.route('/api/public/register', methods=['POST'])
def public_register_patient():
    data = request.json
    name = data.get("name")
    date_of_birth = data.get("date_of_birth")
    gender = data.get("gender")
    contact_no = data.get("contact_no")
    institute_id = data.get("institute_id")
    address = data.get("address")
    email = data.get("email")
    patient_type = data.get("patient_type")
    
    if not institute_id:
        return jsonify({"error": "Institute ID is required"}), 400
        
    if not all([name, date_of_birth, gender, contact_no, address, email, patient_type]):
        return jsonify({"error": "Missing required fields"}), 400

    patient_data = {
        "name": name,
        "date_of_birth": date_of_birth,
        "gender": gender,
        "contact_no": contact_no,
        "institute_id": institute_id,
        "email": email,
        "address": address,
        "patient_type": patient_type,
        "workflow_status": "inactive",
        "bill_status": "none",
        "lab_status": "none",
        "lab_tests": [],
        "appointments": []
    }

    result_id = database.register_patient(patient_data)
    if result_id is None:
        return jsonify({"error": "Patient with this Institute ID already exists"}), 409
        
    return jsonify({"message": "Patient registered successfully", "institute_id": result_id}), 201

# ---- STAFF & FAMILY REGISTRATION ENDPOINTS ----

def generate_relation_id(psrn_id, relation, existing_family):
    rel = str(relation).strip().upper()
    prefix = "OTHER"
    if "SON" in rel: prefix = "SON"
    elif "DAUGHTER" in rel: prefix = "DAUGHTER"
    elif "SPOUSE" in rel or "WIFE" in rel or "HUSBAND" in rel: prefix = "SPOUSE"
    elif "FATHER-IN-LAW" in rel: prefix = "FIL"
    elif "MOTHER-IN-LAW" in rel: prefix = "MIL"
    elif "FATHER" in rel: prefix = "FATHER"
    elif "MOTHER" in rel: prefix = "MOTHER"
    
    always_number = prefix in ["SON", "DAUGHTER", "OTHER"]
    
    existing_ids = [f.get("institute_id", "") for f in existing_family if f.get("institute_id", "").startswith(f"{psrn_id}-{prefix}")]
    
    if not existing_ids:
        return f"{psrn_id}-{prefix}1" if always_number else f"{psrn_id}-{prefix}"
        
    max_idx = 0
    unnumbered_exists = False
    
    for eid in existing_ids:
        suffix = eid[len(f"{psrn_id}-{prefix}"):]
        if suffix == "":
            unnumbered_exists = True
        elif suffix.isdigit():
            max_idx = max(max_idx, int(suffix))
            
    if max_idx == 0 and unnumbered_exists:
        max_idx = 1
        
    next_idx = max_idx + 1
    return f"{psrn_id}-{prefix}{next_idx}"

@public_bp.route('/api/public/register_staff', methods=['POST'])
def public_register_staff():
    data = request.json
    primary = data.get("primary")
    dependants = data.get("dependants", [])

    if not primary or not primary.get("psrn_id"):
        return jsonify({"error": "Primary member details and PSRN ID are required"}), 400

    psrn_id = primary.get("psrn_id")

    # Register Primary
    primary_data = {
        "name": primary.get("name"),
        "date_of_birth": primary.get("date_of_birth"),
        "gender": primary.get("gender"),
        "contact_no": primary.get("contact_no"),
        "institute_id": psrn_id,  # Primary gets PSRN as institute ID
        "psrn_id": psrn_id,
        "relation": "Self",
        "email": primary.get("email"),
        "address": primary.get("address"),
        "patient_type": primary.get("patient_type", "Faculty"),
        "workflow_status": "inactive",
        "bill_status": "none",
        "lab_status": "none"
    }

    result_id = database.register_patient(primary_data)
    if result_id is None:
        return jsonify({"error": f"PSRN ID {psrn_id} is already registered."}), 409

    # Register Dependants sequentially
    current_family = []
    for dep in dependants:
        dep_id = generate_relation_id(psrn_id, dep.get("relation", "Other"), current_family)
        dep_data = {
            "name": dep.get("name"),
            "date_of_birth": dep.get("date_of_birth"),
            "gender": dep.get("gender"),
            "contact_no": dep.get("contact_no") or primary.get("contact_no"),
            "institute_id": dep_id,
            "psrn_id": psrn_id,
            "relation": dep.get("relation"),
            "email": dep.get("email") or primary.get("email"),
            "address": dep.get("address") or primary.get("address"),
            "patient_type": "Dependant",
            "workflow_status": "inactive",
            "bill_status": "none",
            "lab_status": "none"
        }
        database.register_patient(dep_data)
        current_family.append(dep_data)

    return jsonify({"message": "Staff and dependants registered successfully", "institute_id": psrn_id}), 201

@public_bp.route('/api/public/send_registration_otp', methods=['POST'])
def send_registration_otp():
    data = request.json
    email = data.get("email")
    if not email:
        return jsonify({"error": "Email is required"}), 400
        
    otp = generate_otp()
    if database.redis_client:
        database.redis_client.setex(f"otp_{email}", 300, otp)
    else:
        return jsonify({"error": "Failed to generate OTP (Redis offline)"}), 500
        
    subject = "Your BITS Medical Centre Registration OTP"
    body = f"Hello,\n\nYour OTP to verify your Staff Registration is: {otp}\n\nThis code will expire in 5 minutes.\n\nRegards,\nBITS Pilani Medical Centre"
    
    send_email(email, subject, body)
    
    return jsonify({"message": "OTP sent successfully"}), 200

@public_bp.route('/api/public/verify_registration_otp', methods=['POST'])
def verify_registration_otp():
    data = request.json
    email = data.get("email")
    user_otp = data.get("otp")
    
    if not email or not user_otp:
        return jsonify({"error": "Email and OTP are required"}), 400
        
    if not database.redis_client:
        return jsonify({"error": "OTP service unavailable"}), 500
        
    stored_otp = database.redis_client.get(f"otp_{email}")
    if not stored_otp:
        return jsonify({"error": "OTP expired or not found. Please request a new one."}), 400
        
    attempts_key = f"otp_attempts_{email}"
    attempts = database.redis_client.incr(attempts_key)
    database.redis_client.expire(attempts_key, 300)
    if isinstance(attempts, int) and attempts > 5:
        database.redis_client.delete(f"otp_{email}")
        return jsonify({"error": "Too many invalid attempts. Please request a new OTP."}), 429

    if not secrets.compare_digest(str(stored_otp), str(user_otp)):
        return jsonify({"error": "Invalid OTP"}), 400

        
    database.redis_client.delete(f"otp_{email}", attempts_key)
    return jsonify({"message": "OTP verified successfully"}), 200

@public_bp.route('/api/public/verify', methods=['POST'])
def public_verify_patient():
    data = request.json
    institute_id = data.get("institute_id")
    if not institute_id:
        return jsonify({"error": "Institute ID is required"}), 400
        
    patient = database.get_patient_by_id(institute_id)
    if not patient:
        return jsonify({"error": "No patient found with this Institute ID"}), 404
        
    if patient.get("account_status") == "archived":
        return jsonify({"error": "This ID belongs to a former student/staff member and is no longer eligible for active appointments. Please contact the Hospital Receptionist."}), 403

    # Check if receptionist JWT token is provided
    is_receptionist = False
    try:
        verify_jwt_in_request(optional=True)
        claims = get_jwt()
        if claims and claims.get("role") == "receptionist":
            is_receptionist = True
    except:
        pass

    if is_receptionist:
        patient_copy = dict(patient)
        strip_public_patient_emr(patient_copy)
        return jsonify(patient_copy), 200
        
    email = patient.get("email")
    if not email:
        return jsonify({"error": "Patient does not have a registered email address for OTP."}), 400
        
    otp = generate_otp()
    if not database.store_patient_otp(institute_id, otp):
        return jsonify({"error": "Failed to generate OTP"}), 500
        
    # Mask email for frontend
    try:
        user, domain = email.split('@')
        masked_email = user[0] + "***@" + domain
    except:
        masked_email = "your registered email"
        
    subject = "Your BITS Medical Centre OTP"
    body = f"Dear {patient.get('name')},\n\nYour OTP to verify your appointment booking is: {otp}\n\nThis code will expire in 5 minutes.\n\nRegards,\nBITS Pilani Medical Centre"
    
    send_email(email, subject, body)
        
    return jsonify({
        "requires_otp": True,
        "email": masked_email
    }), 200

@public_bp.route('/api/public/verify-otp', methods=['POST'])
def public_verify_otp():
    data = request.json
    institute_id = data.get("institute_id")
    otp = data.get("otp")
    
    if not institute_id or not otp:
        return jsonify({"error": "Institute ID and OTP are required"}), 400
        
    success, msg = database.verify_patient_otp(institute_id, otp)
    if not success:
        return jsonify({"error": msg}), 400
        
    patient = database.get_patient_by_id(institute_id)
    if not patient:
        return jsonify({"error": "No patient found"}), 404

    # Check if receptionist JWT token is provided
    is_receptionist = False
    try:
        verify_jwt_in_request(optional=True)
        claims = get_jwt()
        if claims and claims.get("role") == "receptionist":
            is_receptionist = True
    except:
        pass

    patient_copy = dict(patient)
    if is_receptionist:
        strip_public_patient_emr(patient_copy)
        
    return jsonify({
        "message": "OTP verified successfully", 
        "institute_id": patient_copy.get("institute_id"), 
        "name": patient_copy.get("name"),
        "psrn_id": patient_copy.get("psrn_id"),
        "doctor_assigned": patient_copy.get("doctor_assigned"),
        "appointments": patient_copy.get("appointments", []),
        "bill_status": patient_copy.get("bill_status", "none")
    }), 200

@public_bp.route('/api/public/doctor-availability/<doctor_username>', methods=['GET'])
def public_doctor_availability(doctor_username):
    date_str = request.args.get('date')
    if not date_str:
        return jsonify({"error": "Date is required"}), 400
        
    # Get all active appointments for the day
    appointments_on_date = list(database.visits.find({
        "doctor_username": doctor_username,
        "time": {"$regex": f"^{date_str}[T ]"},
        "status": {"$in": ["upcoming", "booked", "confirmed", "checked_in", "consultation", "Upcoming", "Consultation"]}
    }))
    
    time_counts = {}
    for app in appointments_on_date:
        time_counts[app["time"]] = time_counts.get(app["time"], 0) + 1
        
    # Full slots are those with >= 3 appointments
    full_slots = []
    for time_str, count in time_counts.items():
        if count >= 3:
            try:
                if 'T' in time_str:
                    slot_time = time_str.split('T')[1]
                else:
                    slot_time = time_str.split(' ')[1]
                
                # Keep only HH:MM
                if len(slot_time) > 5:
                    slot_time = slot_time[:5]
                    
                full_slots.append(slot_time)
            except IndexError:
                pass
                
    return jsonify({"full_slots": full_slots}), 200

def validate_appointment_slot(institute_id, doctor_username, appointment_time, force, booked_by):
    if institute_id:
        institute_id = institute_id.upper()

    # Block past dates in IST (UTC+5:30)
    from datetime import datetime, timezone, timedelta
    ist_now = datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)
    today_ist = ist_now.date()
    
    try:
        if "T" in appointment_time:
            app_date_str = appointment_time.split("T")[0]
        else:
            app_date_str = appointment_time.split(" ")[0]
        
        app_date = datetime.strptime(app_date_str, "%Y-%m-%d").date()
        from flask import current_app
        is_testing = current_app.config.get("TESTING", False)
        if not is_testing and app_date < today_ist:
            return False, (jsonify({"error": "Cannot book appointments in the past."}), 400)
    except Exception as e:
        print("Error validating past date:", str(e))

    # Check if doctor is on leave
    try:
        if "T" in appointment_time:
            app_date_str = appointment_time.split("T")[0]
        else:
            app_date_str = appointment_time.split(" ")[0]
        
        leave_match = database.leaves.find_one({
            "doctor_username": doctor_username,
            "start_date": {"$lte": app_date_str},
            "end_date": {"$gte": app_date_str}
        })
        if leave_match:
            doctor = database.users.find_one({"username": doctor_username})
            doc_name = doctor.get("display_name") if doctor else doctor_username
            return False, (jsonify({"error": f"Doctor {doc_name} is on leave on this day."}), 400)
    except Exception as e:
        print("Error validating doctor leave:", str(e))

    active_statuses = ["upcoming", "booked", "confirmed", "checked_in", "consultation", "Upcoming", "Consultation"]
    
    # HARD BLOCK: Same doctor, same slot
    same_slot_count = database.visits.count_documents({
        "institute_id": institute_id,
        "doctor_username": doctor_username,
        "time": appointment_time,
        "status": {"$in": active_statuses}
    })
    
    if same_slot_count > 0:
        return False, (jsonify({"error": "You already have an active appointment with this doctor at the exact same time slot."}), 409)

    # PATIENT LIMIT VALIDATION
    patient_active_count = database.visits.count_documents({
        "institute_id": institute_id,
        "status": {"$in": active_statuses}
    })
    
    if patient_active_count >= 3:
        return False, (jsonify({"error": "You have reached the maximum limit of 3 active appointments. Please complete all previous appointments with the doctor before booking another appointment."}), 403)
        
    warnings = []
    if patient_active_count > 0:
        warnings.append("You already have an active appointment.")

    # CAPACITY VALIDATION
    try:
        # Extract just the date part (e.g., '2026-06-21')
        date_str = appointment_time.split("T")[0]
    except Exception:
        date_str = appointment_time.split(" ")[0]
        
    # Count active appointments for this specific slot
    active_count = database.visits.count_documents({
        "doctor_username": doctor_username,
        "time": appointment_time,
        "status": {"$in": active_statuses}
    })
    
    if active_count >= 3:
        # The slot is full. Check if the doctor has ANY slots left for the whole day.
        doctor = database.users.find_one({"username": doctor_username, "role": "doctor"})
        
        # Get all active appointments for the day
        appointments_on_date = list(database.visits.find({
            "doctor_username": doctor_username,
            "time": {"$regex": f"^{date_str}[T ]"},
            "status": {"$in": active_statuses}
        }))
        
        time_counts = {}
        for app in appointments_on_date:
            normalized_time = app["time"].replace(" ", "T")
            time_counts[normalized_time] = time_counts.get(normalized_time, 0) + 1
            
        # Determine day of week
        try:
            from datetime import datetime
            date_obj = datetime.strptime(date_str, "%Y-%m-%d")
            day_name = date_obj.strftime("%A")
            
            # Find the shift
            shift = next((s for s in doctor.get("schedule", []) if day_name in s.get("duty_days", [])), None)
            has_available_slot = False
            
            if shift:
                start_h, start_m = map(int, shift["start_time"].split(":"))
                end_h, end_m = map(int, shift["end_time"].split(":"))
                
                curr_time = datetime(2000, 1, 1, start_h, start_m)
                end_time = datetime(2000, 1, 1, end_h, end_m)
                
                while curr_time <= end_time:
                    slot_str = f"{date_str}T{curr_time.strftime('%H:%M')}"
                    if time_counts.get(slot_str, 0) < 3:
                        has_available_slot = True
                        break
                    from datetime import timedelta
                    curr_time += timedelta(minutes=10)
            else:
                # If no shift found but they're trying to book, assume there's availability we can't calculate
                has_available_slot = True
                
            if not has_available_slot:
                return False, (jsonify({"error": "Doctor is not available for appointments on the selected day as all appointment slots are fully booked."}), 409)
        except Exception as e:
            print("Error calculating daily schedule availability:", str(e))
            
        return False, (jsonify({"error": "The selected appointment slot is fully booked and is no longer available."}), 409)
        
    if active_count in [1, 2]:
        warnings.append("This slot is already booked by another patient but still has remaining availability.")
        
    if warnings and not force:
        combined_warning = " ".join(warnings) + " Do you want to proceed?"
        return False, (jsonify({
            "warning": combined_warning,
            "requires_confirmation": True
        }), 409)

    return True, None

@public_bp.route('/api/public/book-appointment', methods=['POST'])
def public_book_appointment():
    data = request.json
    institute_id = data.get("institute_id")
    if institute_id:
        institute_id = institute_id.upper()
    doctor_username = data.get("doctor_username")
    appointment_time = data.get("time") 
    force = data.get("force", False)
    booked_by = data.get("booked_by", "patient")
    
    if not all([institute_id, doctor_username, appointment_time]):
        return jsonify({"error": "Missing required fields"}), 400
        
    patient = database.get_patient_by_id(institute_id)
    if not patient or patient.get("account_status") == "archived":
        return jsonify({"error": "This ID belongs to a former student/staff member and is no longer eligible for active appointments. Please contact the Hospital Receptionist."}), 403
        
    is_valid, error_response = validate_appointment_slot(institute_id, doctor_username, appointment_time, force, booked_by)
    if not is_valid:
        return error_response

    doctor = database.users.find_one({"username": doctor_username, "role": "doctor"})
    doctor_name = doctor.get("display_name") if doctor else doctor_username
    
    initial_status = "confirmed" if booked_by == "receptionist" else "booked"
    
    if database.book_appointment(institute_id, doctor_username, doctor_name, appointment_time, status=initial_status, booked_by=booked_by):
        return jsonify({"message": "Appointment booked successfully"}), 200
    return jsonify({"error": "Failed to book appointment"}), 400

@public_bp.route('/api/public/check-active-appointments/<institute_id>', methods=['GET'])
def check_active_appointments(institute_id):
    patient = database.get_patient_by_id(institute_id)
    if not patient:
        return jsonify({"error": "Patient not found"}), 404
        
    active_appointments = []
    # Fetch all upcoming/consultation visits from the visits collection
    visits = list(database.visits.find({"institute_id": institute_id, "status": {"$in": ["upcoming", "consultation"]}}))
    for v in visits:
        active_appointments.append({
            "doctor_username": v.get("doctor_username"),
            "doctor_name": v.get("doctor_name", v.get("doctor_username")),
            "time": v.get("time")
        })
    
    return jsonify({"active_appointments": active_appointments}), 200

@public_bp.route('/api/public/leaves', methods=['GET'])
def get_public_leaves():
    try:
        all_leaves = list(database.leaves.find({}, {"_id": 0}))
        return jsonify(all_leaves), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Central S3 client is imported at module top level
