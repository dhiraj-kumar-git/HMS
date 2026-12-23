import pytest
from flask_jwt_extended import create_access_token

def test_pay_bill_unauthorized(client, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "doctor"})
    res = client.post("/api/pay_bill", headers={"Authorization": f"Bearer {token}"}, json={})
    assert res.status_code == 403

def test_pay_bill_missing_institute_id(client, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    res = client.post("/api/pay_bill", headers={"Authorization": f"Bearer {token}"}, json={"visit_id": "v1"})
    assert res.status_code == 400

def test_pay_bill_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mocker.patch("database.pay_bill", return_value={"success": True, "invoice_no": "INV-123"})
    res = client.post("/api/pay_bill", headers={"Authorization": f"Bearer {token}"}, json={"institute_id": "I123"})
    assert res.status_code == 200

def test_cancel_bill_success(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mocker.patch("database.cancel_bill", return_value={"success": True})
    res = client.post("/api/cancel_bill", headers={"Authorization": f"Bearer {token}"}, json={"institute_id": "I123"})
    assert res.status_code == 200

def test_get_bills_history(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mocker.patch("database.get_bill_history_patients", return_value={"bills": []})
    res = client.get("/api/medical_store/bills", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200

def test_get_bills_stats(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mocker.patch("database.get_bill_history_stats", return_value={"total": 100})
    res = client.get("/api/medical_store/bills/stats?start_date=2023-01-01T00:00:00Z", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200

def test_add_medicine(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mocker.patch("database.add_medicine", return_value="MED-123")
    res = client.post(
        "/api/inventory/add",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "item_name": "Paracetamol",
            "qty": 50,
            "sale_rate": 12.5,
            "batch_number": "BATCH-1",
            "expiry_date": "12/28",
        },
    )
    assert res.status_code == 201


def test_add_medicine_rejects_empty_and_invalid_payloads(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mock_add = mocker.patch("database.add_medicine", return_value="MED-123")
    headers = {"Authorization": f"Bearer {token}"}

    # Completely empty object
    res_empty = client.post("/api/inventory/add", headers=headers, json={})
    assert res_empty.status_code == 400

    # Zero sale rate
    res_zero_rate = client.post(
        "/api/inventory/add",
        headers=headers,
        json={"item_name": "Paracetamol", "qty": 10, "sale_rate": 0, "batch_number": "B1", "expiry_date": "12/28"},
    )
    assert res_zero_rate.status_code == 400

    # Negative quantity
    res_neg_qty = client.post(
        "/api/inventory/add",
        headers=headers,
        json={"item_name": "Paracetamol", "qty": -1, "sale_rate": 10, "batch_number": "B1", "expiry_date": "12/28"},
    )
    assert res_neg_qty.status_code == 400

    # Invalid expiry format
    res_bad_exp = client.post(
        "/api/inventory/add",
        headers=headers,
        json={"item_name": "Paracetamol", "qty": 10, "sale_rate": 10, "batch_number": "B1", "expiry_date": "invalid"},
    )
    assert res_bad_exp.status_code == 400
    mock_add.assert_not_called()

def test_get_inventory(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "admin"})
    mocker.patch("database.get_inventory", return_value=[{"item_name": "Paracetamol"}])
    res = client.get("/api/inventory", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200

def test_dropdown_medicines(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    mocker.patch("app.routes.inventory_routes.load_medicines_from_config", return_value=[{"item_name": "Paracetamol"}])
    res = client.get("/api/dropdown/medicines", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200


def test_pay_and_cancel_bill_forward_specific_errors(client, mocker, app):
    with app.app_context():
        token = create_access_token(identity="user", additional_claims={"role": "medical_store"})
    headers = {"Authorization": f"Bearer {token}"}

    mocker.patch("database.pay_bill", return_value={"success": False, "error": "Bill already paid for this visit"})
    res_pay = client.post("/api/pay_bill", headers=headers, json={"institute_id": "I123"})
    assert res_pay.status_code == 400
    assert res_pay.get_json()["error"] == "Bill already paid for this visit"

    mocker.patch("database.cancel_bill", return_value={"success": False, "error": "Cannot cancel an already paid bill"})
    res_cancel = client.post("/api/cancel_bill", headers=headers, json={"institute_id": "I123"})
    assert res_cancel.status_code == 400
    assert res_cancel.get_json()["error"] == "Cannot cancel an already paid bill"
