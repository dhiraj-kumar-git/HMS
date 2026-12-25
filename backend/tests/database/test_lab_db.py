import pytest
from unittest.mock import MagicMock
from app.database.lab import (
    add_lab_report, get_lab_reports, get_lab_patients,
    load_lab_tests_from_config, get_test_price
)
import app.database.lab as lab_db
import json

def test_add_lab_report(mocker):
    mock_visits = mocker.patch.object(lab_db, 'visits')
    mock_patients = mocker.patch.object(lab_db, 'patients')
    
    mock_visits.find_one.return_value = {"visit_id": "v123"}
    mock_visits.update_one.return_value.modified_count = 1
    
    res = add_lab_report("123", "v123", {"test_name": "Blood"})
    assert res is True

def test_get_lab_reports(mocker):
    mock_patients = mocker.patch.object(lab_db, 'patients')
    mock_patients.aggregate.return_value = [{"institute_id": "123"}]
    mocker.patch("app.database.lab._map_aggregated_patient", return_value={"institute_id": "123"})
    res = get_lab_reports()
    assert len(res) == 1

def test_get_lab_patients(mocker):
    mock_visits = mocker.patch.object(lab_db, 'visits')
    mock_visits.aggregate.return_value = [{
        "visit_id": "v10",
        "opd_no": "202606210010",
        "patient_info": {"institute_id": "123", "_id": "1", "uhid_no": "202601010003", "address": "Budh Bhawan"}
    }]
    res = get_lab_patients()
    assert "confirmed" in res
    assert "upcoming" in res
    assert len(res["confirmed"]) == 1
    assert res["confirmed"][0]["opd_no"] == "202606210010"
    assert res["confirmed"][0]["uhid_no"] == "202601010003"
    assert res["confirmed"][0]["address"] == "Budh Bhawan"
    assert len(res["upcoming"]) == 1

def test_load_lab_tests_from_config_success(mocker):
    mocker.patch("builtins.open", mocker.mock_open(read_data='[{"test_name": "Blood"}]'))
    res = load_lab_tests_from_config()
    assert len(res) == 1
    assert res[0]["test_name"] == "Blood"

def test_load_lab_tests_from_config_failure(mocker):
    mocker.patch("builtins.open", side_effect=Exception("File not found"))
    res = load_lab_tests_from_config()
    assert res == []

def test_get_test_price():
    config = [{"test_name": "Blood", "rates": [10, 20]}]
    res = get_test_price("blood", config)
    assert res == 20
    
    res = get_test_price("unknown", config)
    assert res == 0

def test_validate_and_complete_lab_report(mocker):
    mock_visits = mocker.patch.object(lab_db, 'visits')
    mock_patients = mocker.patch.object(lab_db, 'patients')
    mocker.patch("app.database.lab.load_lab_tests_from_config", return_value=[{"test_name": "Blood", "test_id": "T1"}])

    # Case 1: Visit not found
    mock_visits.find_one.return_value = None
    success, msg = lab_db.validate_and_complete_lab_report("123", "v123")
    assert success is False
    assert "Visit not found" in msg

    # Case 2: Validation success
    mock_visits.find_one.return_value = {
        "visit_id": "v123",
        "institute_id": "123",
        "lab_tests": [{"lab_test": "Blood"}],
        "lab_results_draft": {"Blood": {"value": "Normal"}}
    }
    success, msg = lab_db.validate_and_complete_lab_report("123", "v123")
    assert success is True
    assert "completed" in msg


def test_validate_and_complete_lab_report_preserves_cancelled_tests(mocker):
    mock_visits = mocker.patch.object(lab_db, "visits")
    mocker.patch.object(lab_db, "patients")
    mocker.patch("app.database.lab.load_lab_tests_from_config", return_value=[{"test_name": "Blood", "test_id": "T1"}])

    mock_visits.find_one.return_value = {
        "visit_id": "v123",
        "institute_id": "123",
        "lab_tests": [
            {"lab_test": "Blood", "status": "pending"},
            {"lab_test": "CancelledX", "status": "cancelled"},
        ],
        "lab_results_draft": {"Blood": {"value": "Normal"}},
    }
    ok, _ = lab_db.validate_and_complete_lab_report("123", "v123")
    assert ok is True
    updated_tests = mock_visits.update_one.call_args_list[0][0][1]["$set"]["lab_tests"]
    assert updated_tests == [
        {"lab_test": "Blood", "status": "completed"},
        {"lab_test": "CancelledX", "status": "cancelled"},
    ]


def test_delete_lab_report_reverts_test_status(mocker):
    mock_visits = mocker.patch.object(lab_db, "visits")
    mock_patients = mocker.patch.object(lab_db, "patients")
    mock_visits.update_one.return_value.modified_count = 1
    mock_visits.find_one.return_value = {
        "visit_id": "v1",
        "institute_id": "I1",
        "lab_reports": [],
        "lab_tests": [{"lab_test": "CBC", "status": "completed"}],
    }

    assert lab_db.delete_lab_report("v1", "reports/lab/cbc.pdf", "CBC") is True
    assert mock_visits.update_one.call_count == 2
    assert mock_visits.update_one.call_args_list[1][0][1]["$set"]["lab_tests"][0]["status"] == "pending"
    mock_patients.update_one.assert_called_once_with(
        {"institute_id": "I1"},
        {"$set": {"workflow_status": "lab test pending", "lab_status": "pending"}},
    )


def test_get_lab_patients_pipeline_excludes_empty_invoice_and_cancelled(mocker):
    mock_visits = mocker.patch.object(lab_db, "visits")
    mock_visits.aggregate.return_value = []
    lab_db.get_lab_patients()
    confirmed_match = mock_visits.aggregate.call_args_list[0][0][0][0]["$match"]
    upcoming_match = mock_visits.aggregate.call_args_list[1][0][0][0]["$match"]
    assert confirmed_match["invoice_no"] == {"$nin": [None, ""]}
    assert confirmed_match["status"] == {"$ne": "cancelled"}
    assert upcoming_match["invoice_no"] == {"$in": [None, ""]}


def test_add_lab_report_without_visit_id_prefers_lab_visit(mocker):
    mock_visits = mocker.patch.object(lab_db, "visits")
    mocker.patch.object(lab_db, "patients")
    mock_visits.find_one.return_value = {"visit_id": "v_lab"}
    mock_visits.update_one.return_value.modified_count = 1

    assert lab_db.add_lab_report("I1", None, {"test_name": "CBC"}) is True
    first_query = mock_visits.find_one.call_args_list[0][0][0]
    assert first_query["lab_tests.0"] == {"$exists": True}
    assert first_query["status"] == {"$ne": "cancelled"}

