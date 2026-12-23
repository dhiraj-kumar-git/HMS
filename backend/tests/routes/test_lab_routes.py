import pytest
from unittest.mock import MagicMock
from flask_jwt_extended import create_access_token

def test_save_lab_report_unauthorized(client, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "doctor"})
    res = client.post("/api/lab/save_report", headers={"Authorization": f"Bearer {token}"}, json={})
    assert res.status_code == 403

def test_save_lab_report_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("database.save_lab_results_draft", return_value=True)
    payload = {"institute_id": "123", "visit_id": "v123", "test_name": "Blood", "results": "Normal", "remarks": "None"}
    res = client.post("/api/lab/save_report", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 200

def test_save_lab_report_missing_fields(client, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    payload = {"institute_id": "123", "visit_id": "v123"}
    res = client.post("/api/lab/save_report", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 400

def test_get_lab_reports_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("database.get_lab_reports", return_value=[{"test_name": "Blood"}])
    res = client.get("/api/lab/reports", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert len(res.json) == 1

def test_lab_send_email_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("app.routes.lab_routes.send_email")
    payload = {"recipient_email": "a@b.com", "subject": "Test", "body": "Body", "pdf_base64": "YmFzZTY0", "filename": "t.pdf"}
    res = client.post("/api/lab/send_email", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 200

def test_lab_send_email_missing_fields(client, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    payload = {"recipient_email": "a@b.com"}
    res = client.post("/api/lab/send_email", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 400

def test_get_lab_patients_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("database.get_lab_patients", return_value={"confirmed": [{"institute_id": "123"}], "upcoming": []})
    res = client.get("/api/lab/patients", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200

def test_dropdown_labtests_no_cache(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("app.routes.lab_routes.load_lab_tests_from_config", return_value={"test1": "details"})
    mocker.patch("database.redis_client", None)
    res = client.get("/api/dropdown/labtests", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert "test1" in res.json

def test_save_lab_draft_unauthorized(client, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "doctor"})
    res = client.post("/api/lab/save_draft", headers={"Authorization": f"Bearer {token}"}, json={})
    assert res.status_code == 403

def test_save_lab_draft_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("database.save_lab_results_draft", return_value=True)
    payload = {"institute_id": "123", "visit_id": "v123", "results_draft": {"Hemoglobin": "15"}}
    res = client.post("/api/lab/save_draft", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 200

def test_save_lab_draft_missing_fields(client, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    payload = {"institute_id": "123"}
    res = client.post("/api/lab/save_draft", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 400

def test_complete_patient_report_unauthorized(client, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "doctor"})
    res = client.post("/api/lab/complete_patient_report", headers={"Authorization": f"Bearer {token}"}, json={})
    assert res.status_code == 403

def test_complete_patient_report_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("database.validate_and_complete_lab_report", return_value=(True, "Lab report completed successfully"))
    payload = {"institute_id": "123", "visit_id": "v123"}
    res = client.post("/api/lab/complete_patient_report", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 200
    assert res.json["message"] == "Lab report completed successfully"


def test_delete_lab_report_unauthorized(client, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "doctor"})
    res = client.delete("/api/lab/delete_report", headers={"Authorization": f"Bearer {token}"}, json={})
    assert res.status_code == 403


def test_delete_lab_report_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="lab1", additional_claims={"role": "lab_staff"})
    mocker.patch("database.delete_lab_report", return_value=True)
    mocker.patch("app.routes.lab_routes.s3.delete_object", return_value={})
    payload = {"visit_id": 123, "s3_key": "test_key", "test_name": "Hemoglobin"}
    res = client.delete("/api/lab/delete_report", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert res.status_code == 200
    assert res.json["message"] == "Lab report file deleted successfully"


def test_lab_send_email_rejects_receptionist(client, app):
    with app.app_context():
        token = create_access_token(identity="recep1", additional_claims={"role": "receptionist"})
    res = client.post(
        "/api/lab/send_email",
        headers={"Authorization": f"Bearer {token}"},
        json={"recipient_email": "a@b.com", "subject": "S", "body": "B"},
    )
    assert res.status_code == 403
