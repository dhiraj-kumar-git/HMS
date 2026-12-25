import json
import pytest
from unittest.mock import MagicMock
from flask_jwt_extended import create_access_token
from app import family_access


@pytest.fixture
def otp_headers(app):
    """Headers of a patient with ID 123 who has just verified their OTP."""
    with app.app_context():
        return {"X-Family-Token": family_access.issue_family_token({"institute_id": "123"})}

@pytest.fixture
def staff_payload():
    return {
        "primary": {"name": "Dr. Staff", "psrn_id": "psrn123", "email": "Staff@bits.edu"},
        "dependants": [{"name": "Son Staff", "relation": "Son"}],
    }


def test_public_get_doctors(client, mock_db):
    # Set the mock return value including a demo doctor that must be filtered out
    mock_db["get_all_doctors"].return_value = [
        {"username": "dr_smith", "display_name": "Dr. Smith", "department": "Cardiology"},
        {"username": "demo_doctor1", "display_name": "Demo Doc", "department": "General"},
    ]
    
    response = client.get("/api/public/doctors")
    assert response.status_code == 200
    
    data = json.loads(response.data)
    assert len(data) == 1
    assert data[0]["display_name"] == "Dr. Smith"
    
def test_public_register_patient(client, mock_db):
    payload = {
        "name": "Jane Doe",
        "date_of_birth": "1990-01-01",
        "gender": "Female",
        "contact_no": "1234567890",
        "institute_id": "ST-9999",
        "address": "123 Main St",
        "email": "jane@example.com",
        "patient_type": "Student"
    }
    
    response = client.post("/api/public/register", json=payload)
    assert response.status_code == 201
    
    data = json.loads(response.data)
    assert data["message"] == "Patient registered successfully"
    assert data["institute_id"] == "TEST-123"
    
    # Verify that the mocked function was called
    mock_db["register_patient"].assert_called_once()
    
def test_public_register_patient_missing_fields(client):
    # Missing 'name' and 'gender'
    payload = {
        "date_of_birth": "1990-01-01",
        "contact_no": "1234567890",
        "institute_id": "ST-9999",
        "address": "123 Main St",
        "email": "jane@example.com",
        "patient_type": "Student"
    }
    
    response = client.post("/api/public/register", json=payload)
    assert response.status_code == 400
    
    data = json.loads(response.data)
    assert "error" in data

def registration_headers(app, email):
    with app.app_context():
        return {"X-Registration-Token": family_access.issue_registration_token(email)}

def test_public_register_staff_success(client, mock_db, app):
    payload = {
        "primary": {
            "name": "Dr. Staff",
            "date_of_birth": "1980-01-01",
            "gender": "Male",
            "contact_no": "1234567890",
            "psrn_id": "PSRN123",
            "address": "Campus",
            "email": "staff@bits.edu"
        },
        "dependants": [
            {"name": "Son Staff", "date_of_birth": "2010-01-01", "gender": "Male", "relation": "Son"}
        ]
    }
    
    response = client.post("/api/public/register_staff", json=payload, headers=registration_headers(app, "staff@bits.edu"))
    assert response.status_code == 201
    assert mock_db["register_patient"].call_count == 2
    
def test_send_registration_otp(client, mocker):
    mock_store = mocker.patch("database.store_registration_otp", return_value=True)
    mocker.patch("app.routes.public_routes.send_email")
    
    response = client.post("/api/public/send_registration_otp", json={"email": "test@example.com"})
    assert response.status_code == 200
    mock_store.assert_called_once()

def test_verify_registration_otp(client, mocker):
    mock_verify = mocker.patch("database.verify_registration_otp", return_value=(True, "OTP verified successfully", 200))
    
    response = client.post("/api/public/verify_registration_otp", json={"email": "test@example.com", "otp": "1234"})
    assert response.status_code == 200
    mock_verify.assert_called_once_with("test@example.com", "1234")

def test_public_verify_patient(client, mock_db, mocker):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active", "email": "test@example.com", "name": "Patient"}
    mocker.patch("database.store_patient_otp", return_value=True)
    mocker.patch("app.routes.public_routes.send_email")
    
    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data["requires_otp"] is True

def test_public_verify_otp(client, mock_db, mocker):
    mocker.patch("database.verify_patient_otp", return_value=(True, ""))
    mock_db["get_patient_by_id"].return_value = {"institute_id": "123", "name": "Patient"}
    
    response = client.post("/api/public/verify-otp", json={"institute_id": "123", "otp": "1234"})
    assert response.status_code == 200
    assert json.loads(response.data)["name"] == "Patient"

def test_public_book_appointment_success(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={"display_name": "Dr. Test"})
    mocker.patch("database.visits.count_documents", return_value=0)
    mocker.patch("database.book_appointment", return_value=True)
    
    response = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00"})
    assert response.status_code == 200

def test_public_book_appointment_ignores_spoofed_booked_by(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={"display_name": "Dr. Test"})
    mocker.patch("database.visits.count_documents", return_value=0)
    mock_book = mocker.patch("database.book_appointment", return_value=True)

    response = client.post("/api/public/book-appointment", headers=otp_headers, json={
        "institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00",
        "booked_by": "receptionist", "status": "confirmed"})
    assert response.status_code == 200
    assert mock_book.call_args.kwargs == {"status": "booked", "booked_by": "patient"}

def test_public_book_appointment_patient_limit(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.visits.count_documents", side_effect=[0, 3])
    
    response = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00"})
    assert response.status_code == 403
    assert "maximum limit of 3 active appointments" in json.loads(response.data)["error"]

def test_public_book_appointment_warning(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={"display_name": "Dr. Test"})
    # Each request calls count 3 times. First request (no force): [0, 0, 1]. Second request (force): [0, 0, 1]
    mocker.patch("database.visits.count_documents", side_effect=[0, 0, 1, 0, 0, 1])
    
    # Without force flag
    response = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00"})
    assert response.status_code == 409
    assert json.loads(response.data)["requires_confirmation"] is True
    
    # With force flag
    mocker.patch("database.book_appointment", return_value=True)
    response2 = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00", "force": True})
    assert response2.status_code == 200

def test_public_book_appointment_slot_full(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={
        "display_name": "Dr. Test",
        "schedule": [{"duty_days": ["Sunday"], "start_time": "09:00", "end_time": "10:00"}]
    })
    
    # First count is same slot (0), second is patient limit (0), third is capacity (3)
    mocker.patch("database.visits.count_documents", side_effect=[0, 0, 3])
    mocker.patch("database.visits.find", return_value=[])
    
    response = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T09:00"})
    assert response.status_code == 409
    assert "no longer available" in json.loads(response.data)["error"]

def test_public_book_appointment_day_full(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={
        "display_name": "Dr. Test",
        "schedule": [{"duty_days": ["Sunday"], "start_time": "09:00", "end_time": "09:20"}]
    })
    
    # First count is same slot (0), second is patient limit (0), third is capacity (3)
    mocker.patch("database.visits.count_documents", side_effect=[0, 0, 3])
    # Mock find for the whole day to simulate all slots are full
    # 09:00, 09:10, 09:20 are the slots (3 slots). 3 appointments each = 9.
    fake_appointments = []
    for slot in ["09:00", "09:10", "09:20"]:
        for _ in range(3):
            fake_appointments.append({"time": f"2026-06-21T{slot}"})
    mocker.patch("database.visits.find", return_value=fake_appointments)
    
    response = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T09:00"})
    assert response.status_code == 409
    assert "Doctor is not available" in json.loads(response.data)["error"]

def test_check_active_appointments(client, mock_db, mocker):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.visits.find", return_value=[{"doctor_username": "doc", "time": "10:00", "status": "upcoming"}])
    
    response = client.get("/api/public/check-active-appointments/123")
    assert response.status_code == 200
    data = json.loads(response.data)
    assert len(data["active_appointments"]) == 1

def test_doctor_availability(client, mock_db, mocker):
    mocker.patch("database.visits.find", return_value=[
        {"time": "2026-06-21T10:00"},
        {"time": "2026-06-21T10:00"},
        {"time": "2026-06-21T10:00"},
        {"time": "2026-06-21T10:10"}
    ])
    
    response = client.get("/api/public/doctor-availability/doc?date=2026-06-21")
    assert response.status_code == 200
    data = json.loads(response.data)
    assert "10:00" in data["full_slots"]
    assert "10:10" not in data["full_slots"]

def test_doctor_availability_missing_date(client):
    response = client.get("/api/public/doctor-availability/doc")
    assert response.status_code == 400

def test_send_registration_otp_missing_email(client):
    response = client.post("/api/public/send_registration_otp", json={})
    assert response.status_code == 400

def test_send_registration_otp_store_failure(client, mocker):
    mocker.patch("database.store_registration_otp", return_value=False)
    response = client.post("/api/public/send_registration_otp", json={"email": "test@example.com"})
    assert response.status_code == 500

def test_verify_registration_otp_missing_fields(client):
    response = client.post("/api/public/verify_registration_otp", json={"email": "test@example.com"})
    assert response.status_code == 400

def test_verify_registration_otp_too_many_attempts(client, mocker):
    mocker.patch("database.verify_registration_otp", return_value=(False, "Too many invalid attempts. Please request a new OTP.", 429))
    response = client.post("/api/public/verify_registration_otp", json={"email": "test@example.com", "otp": "1234"})
    assert response.status_code == 429

def test_verify_registration_otp_expired(client, mocker):
    mocker.patch("database.verify_registration_otp", return_value=(False, "OTP expired or not found. Please request a new one.", 400))
    response = client.post("/api/public/verify_registration_otp", json={"email": "test@example.com", "otp": "1234"})
    assert response.status_code == 400

def test_verify_registration_otp_invalid(client, mocker):
    mocker.patch("database.verify_registration_otp", return_value=(False, "Invalid OTP", 400))
    response = client.post("/api/public/verify_registration_otp", json={"email": "test@example.com", "otp": "1234"})
    assert response.status_code == 400

def test_public_verify_patient_missing_id(client):
    response = client.post("/api/public/verify", json={})
    assert response.status_code == 400

def test_public_verify_patient_not_found(client, mock_db):
    mock_db["get_patient_by_id"].return_value = None
    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 404

def test_public_verify_patient_archived(client, mock_db):
    mock_db["get_patient_by_id"].return_value = {"account_status": "archived"}
    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 403

def test_public_verify_patient_no_email(client, mock_db):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active", "email": None}
    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 400

def test_public_verify_patient_otp_fail(client, mock_db, mocker):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active", "email": "test@example.com", "name": "Patient"}
    mocker.patch("database.store_patient_otp", return_value=False)
    
    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 500

def test_public_verify_patient_email_mask_fallback(client, mock_db, mocker):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active", "email": "invalidemail", "name": "Patient"}
    mocker.patch("database.store_patient_otp", return_value=True)
    mocker.patch("app.routes.public_routes.send_email")
    
    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 200
    data = json.loads(response.data)
    assert data["email"] == "your registered email"

def test_public_verify_otp_missing_fields(client):
    response = client.post("/api/public/verify-otp", json={"institute_id": "123"})
    assert response.status_code == 400

def test_public_verify_otp_failure(client, mock_db):
    mock_db["verify_patient_otp"].return_value = (False, "Invalid OTP")
    response = client.post("/api/public/verify-otp", json={"institute_id": "123", "otp": "0000"})
    assert response.status_code == 400

def test_public_verify_otp_patient_not_found(client, mock_db):
    mock_db["verify_patient_otp"].return_value = (True, "")
    mock_db["get_patient_by_id"].return_value = None
    response = client.post("/api/public/verify-otp", json={"institute_id": "123", "otp": "1234"})
    assert response.status_code == 404

def test_public_book_appointment_receptionist_warning(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={"display_name": "Dr. Test"})
    # First count is same slot (0), second is patient limit (0), third is capacity (1)
    mocker.patch("database.visits.count_documents", side_effect=[0, 0, 1])
    
    # Booked by receptionist
    response = client.post("/api/public/book-appointment", headers=otp_headers, json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00", "booked_by": "receptionist"})
    assert response.status_code == 409
    assert "proceed?" in json.loads(response.data)["warning"]


def test_public_book_appointment_day_full_12h_ampm_schedule(client, mock_db, mocker, otp_headers):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mocker.patch("database.users.find_one", return_value={
        "display_name": "Dr. Test",
        "schedule": [{"duty_days": ["Sunday"], "start_time": "09:00 AM", "end_time": "09:20 AM"}],
    })
    mocker.patch("database.visits.count_documents", side_effect=[0, 0, 3])
    fake_appointments = [{"time": f"2026-06-21T{slot}"} for slot in ("09:00", "09:10", "09:20") for _ in range(3)]
    mocker.patch("database.visits.find", return_value=fake_appointments)

    response = client.post("/api/public/book-appointment", headers=otp_headers, json={
        "institute_id": "123",
        "doctor_username": "doc",
        "time": "2026-06-21T09:00",
    })
    assert response.status_code == 409
    assert "Doctor is not available" in json.loads(response.data)["error"]


def test_check_active_appointments_uppercases_and_includes_booked(client, mock_db, mocker):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active"}
    mock_find = mocker.patch("database.visits.find", return_value=[{"doctor_username": "doc", "time": "2026-06-21T10:00", "status": "booked"}])

    response = client.get("/api/public/check-active-appointments/abc123")
    assert response.status_code == 200
    assert len(json.loads(response.data)["active_appointments"]) == 1
    query = mock_find.call_args[0][0]
    assert query["institute_id"] == "ABC123"
    assert "booked" in query["status"]["$in"]
    assert "confirmed" in query["status"]["$in"]


def test_public_verify_smtp_failure_returns_502(client, mock_db, mocker):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active", "email": "test@example.com", "name": "Patient"}
    mocker.patch("database.store_patient_otp", return_value=True)
    mocker.patch("app.routes.public_routes.send_email", side_effect=RuntimeError("SMTP unavailable"))

    response = client.post("/api/public/verify", json={"institute_id": "123"})
    assert response.status_code == 502
    assert "Failed to send OTP email" in json.loads(response.data)["error"]


def test_public_routes_malformed_json_returns_400(client):
    response = client.post("/api/public/book-appointment", data="{bad-json", content_type="application/json")
    assert response.status_code == 400


# ---------------------------------------------------------------- booking needs a verified OTP

@pytest.mark.parametrize("holder, patient, allowed", [
    ({"institute_id": "123"}, {}, True),                                           # themselves
    ({"institute_id": "P1", "psrn_id": "P1"}, {"psrn_id": "P1"}, True),            # primary, for a dependant
    ({"institute_id": "P1-SON1", "psrn_id": "P1"}, {"psrn_id": "P1"}, True),       # another family member
    ({"institute_id": "999"}, {}, False),                                          # a different patient
    ({"institute_id": "P2", "psrn_id": "P2"}, {"psrn_id": "P1"}, False),           # a different family
    (None, {}, False),                                                             # no OTP at all
])
def test_public_booking_only_for_verified_patient_or_family(client, app, mock_db, mocker, holder, patient, allowed):
    mock_db["get_patient_by_id"].return_value = {"account_status": "active", **patient}
    mocker.patch("app.routes.public_routes.validate_appointment_slot", return_value=(True, None))
    mocker.patch("database.users.find_one", return_value={"display_name": "Dr. Test"})
    mock_book = mocker.patch("database.book_appointment", return_value=True)
    headers = {}
    if holder:
        with app.app_context():
            headers = {"X-Family-Token": family_access.issue_family_token(holder)}

    res = client.post("/api/public/book-appointment", headers=headers,
                      json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00"})
    if allowed:
        assert res.status_code == 200
    else:
        assert res.status_code == 403 and res.json["verification_required"] is True
        mock_book.assert_not_called()


def test_public_booking_refuses_expired_verification(client, mock_db, mocker, otp_headers):
    mocker.patch.object(family_access, "FAMILY_TOKEN_MAX_AGE", -1)
    mock_book = mocker.patch("database.book_appointment")
    res = client.post("/api/public/book-appointment", headers=otp_headers,
                      json={"institute_id": "123", "doctor_username": "doc", "time": "2026-06-21T10:00"})
    assert res.status_code == 403 and res.json["verification_required"] is True
    mock_book.assert_not_called()


# ---------------------------------------------------------------- staff registration needs a verified email

def test_register_staff_after_email_otp(client, mock_db, mocker, staff_payload):
    mocker.patch("database.verify_registration_otp", return_value=(True, "OTP verified successfully", 200))
    res = client.post("/api/public/verify_registration_otp", json={"email": "staff@BITS.edu ", "otp": "1234"})
    headers = {"X-Registration-Token": res.json["registration_token"]}
    assert client.post("/api/public/register_staff", json=staff_payload, headers=headers).status_code == 201


def test_wrong_registration_otp_gives_no_token(client, mocker):
    mocker.patch("database.verify_registration_otp", return_value=(False, "Invalid OTP", 400))
    res = client.post("/api/public/verify_registration_otp", json={"email": "staff@bits.edu", "otp": "0000"})
    assert "registration_token" not in res.json


@pytest.mark.parametrize("case", ["none", "other_email", "expired", "family_token"])
def test_register_staff_refused_without_verified_email(client, app, mock_db, mocker, staff_payload, otp_headers, case):
    headers = {
        "none": {},
        "other_email": registration_headers(app, "someone@else.com"),
        "expired": registration_headers(app, "staff@bits.edu"),
        "family_token": {"X-Registration-Token": otp_headers["X-Family-Token"]},
    }[case]
    if case == "expired":
        mocker.patch.object(family_access, "REGISTRATION_TOKEN_MAX_AGE", -1)
    res = client.post("/api/public/register_staff", json=staff_payload, headers=headers)
    assert res.status_code == 403 and res.json["verification_required"] is True
    mock_db["register_patient"].assert_not_called()


@pytest.mark.parametrize("role, status", [("receptionist", 201), ("admin", 201), ("doctor", 403)])
def test_register_staff_by_login(client, app, mock_db, staff_payload, role, status):
    with app.app_context():
        token = create_access_token(identity="u", additional_claims={"role": role})
    res = client.post("/api/public/register_staff", json=staff_payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == status


def test_register_staff_saves_lowercase_psrn_in_capitals(client, app, mock_db, staff_payload):
    staff_payload["primary"]["psrn_id"] = " psrn123 "
    res = client.post("/api/public/register_staff", json=staff_payload, headers=registration_headers(app, "staff@bits.edu"))
    assert res.status_code == 201 and res.json["institute_id"] == "PSRN123"
    primary, child = [c.args[0] for c in mock_db["register_patient"].call_args_list]
    assert primary["psrn_id"] == primary["institute_id"] == child["psrn_id"] == "PSRN123"
    assert child["institute_id"] == "PSRN123-SON1"
