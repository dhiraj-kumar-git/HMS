import json
import logging
import os
import re
from app.database.core import *
from app.database.patients import _map_aggregated_patient

logger = logging.getLogger(__name__)

def add_lab_report(institute_id, visit_id, report_details, auto_complete=False):
    if visit_id:
        visit = visits.find_one({"visit_id": visit_id})
    else:
        # Prefer the most recent active/un-cancelled visit that actually has lab tests
        visit = visits.find_one(
            {"institute_id": institute_id, "lab_tests.0": {"$exists": True}, "status": {"$ne": "cancelled"}},
            sort=[("booked_at", -1)],
        )
        if not visit:
            visit = visits.find_one({"institute_id": institute_id}, sort=[("booked_at", -1)])
        
    if not visit: return False
    
    # Push the report
    result = visits.update_one(
        {"visit_id": visit["visit_id"]},
        {"$push": {"lab_reports": {**report_details, "timestamp": datetime.now(timezone.utc).isoformat()}}}
    )
    
    if auto_complete:
        # Mark specified test or all tests as completed
        target_test = report_details.get("test_name")
        if target_test:
            visits.update_one(
                {"visit_id": visit["visit_id"], "lab_tests.lab_test": target_test},
                {"$set": {"lab_tests.$.status": "completed"}}
            )
            # Clear draft if all tests are now completed
            updated_visit = visits.find_one({"visit_id": visit["visit_id"]})
            if updated_visit and all(t.get("status") == "completed" for t in updated_visit.get("lab_tests", [])):
                visits.update_one(
                    {"visit_id": visit["visit_id"]},
                    {"$unset": {"lab_results_draft": ""}}
                )
        else:
            visits.update_one(
                {"visit_id": visit["visit_id"]},
                {"$set": {"lab_tests.$[].status": "completed"}, "$unset": {"lab_results_draft": ""}}
            )
        
        patient = patients.find_one({"institute_id": institute_id})
        if patient:
            new_workflow_status = patient.get("workflow_status", "completed")
            if new_workflow_status == "lab test pending":
                target_visit = visits.find_one({"visit_id": visit["visit_id"]}) or visit
                tests = target_visit.get("lab_tests", [])
                if tests and all(t.get("status") in ("completed", "cancelled") for t in tests):
                    new_workflow_status = "completed"
                    patients.update_one(
                        {"institute_id": institute_id},
                        {"$set": {"workflow_status": new_workflow_status, "lab_status": "completed"}}
                    )
                else:
                    patients.update_one(
                        {"institute_id": institute_id},
                        {"$set": {"lab_status": "partially completed"}}
                    )
    
    return result.modified_count > 0

# Retrieve all patients with lab reports
def get_lab_reports():
    pipeline = [
        {"$lookup": {
            "from": "visits",
            "localField": "institute_id",
            "foreignField": "institute_id",
            "as": "patient_visits"
        }},
        {"$match": {
            "patient_visits": {
                "$elemMatch": {
                    "lab_reports.0": {"$exists": True}
                }
            }
        }}
    ]
    pts = list(patients.aggregate(pipeline))
    reports = []
    for p in pts:
        assembled = _map_aggregated_patient(p)
        if assembled:
            assembled.pop("_id", None)
            reports.append(assembled)
    return reports


# Mark a patient as complete (workflow_status "completed") when no meds/labs are given
# (This is now largely replaced by the two-step consultation flow)

def _process_lab_orders(raw_orders, is_confirmed):
    result = []
    for order in raw_orders:
        patient = order["patient_info"]
        patient["_id"] = str(patient["_id"])
        
        # Override root properties with this specific order's details
        patient["prescriptions"] = order.get("prescriptions", [])
        patient["prescription_details"] = order.get("prescription_details", [])
        patient["lab_tests"] = order.get("lab_tests", [])
        patient["lab_reports"] = order.get("lab_reports", [])
        patient["remarks"] = order.get("remarks", [])
        patient["lab_results_draft"] = order.get("lab_results_draft", {})
        
        # Override global statuses with order-specific logical statuses
        patient["bill_status"] = "paid" if is_confirmed else "pending"
        patient["lab_status"] = "pending"
        patient["workflow_status"] = "lab test pending" if is_confirmed else "consultation completed"
        
        # Calculate age
        if "date_of_birth" in patient and isinstance(patient["date_of_birth"], datetime):
            dob = patient["date_of_birth"]
            now = datetime.now(timezone.utc)
            patient["age"] = now.year - dob.year - ((now.month, now.day) < (dob.month, dob.day))
            patient["date_of_birth"] = dob.isoformat()
            
        patient["visit_id"] = order.get("visit_id")
        patient["opd_no"] = order.get("opd_no", "")
        if not patient.get("uhid_no") and patient.get("institute_id"):
            patient["uhid_no"] = patient["institute_id"]
        patient["address"] = patient.get("address") or ""
        patient["invoice_no"] = order.get("invoice_no")
        patient["consultation_completed_time"] = order.get("consultation_completed_time")
        patient["doctor_name"] = order.get("doctor_name")
        
        # Convert any other dates
        if "registration_time" in patient and isinstance(patient["registration_time"], datetime):
            patient["registration_time"] = patient["registration_time"].isoformat()
            
        result.append(patient)
    return result

def get_lab_patients():
    # 1. Confirmed Pipeline (invoice_no exists and non-empty, pending lab tests, not cancelled)
    confirmed_pipeline = [
        {"$match": {
            "invoice_no": {"$nin": [None, ""]},
            "status": {"$ne": "cancelled"},
            "lab_tests.status": "pending"
        }},
        {
            "$lookup": {
                "from": "patients",
                "localField": "institute_id",
                "foreignField": "institute_id",
                "as": "patient_info"
            }
        },
        {"$unwind": "$patient_info"}
    ]
    raw_confirmed = list(visits.aggregate(confirmed_pipeline))
    confirmed = _process_lab_orders(raw_confirmed, is_confirmed=True)

    # 2. Upcoming Pipeline (no invoice_no, status completed, pending lab tests)
    upcoming_pipeline = [
        {"$match": {
            "invoice_no": {"$in": [None, ""]},
            "status": "completed",
            "lab_tests.status": "pending"
        }},
        {
            "$lookup": {
                "from": "patients",
                "localField": "institute_id",
                "foreignField": "institute_id",
                "as": "patient_info"
            }
        },
        {"$unwind": "$patient_info"}
    ]
    raw_upcoming = list(visits.aggregate(upcoming_pipeline))
    upcoming = _process_lab_orders(raw_upcoming, is_confirmed=False)

    return {
        "confirmed": confirmed,
        "upcoming": upcoming
    }

# ---- BULK REGISTRATION FUNCTIONS ----


def save_lab_results_draft(institute_id, visit_id, results_draft):
    if visit_id:
        visit = visits.find_one({"visit_id": visit_id})
    else:
        visit = visits.find_one({"institute_id": institute_id}, sort=[("booked_at", -1)])
        
    if not visit: return False
    
    res = visits.update_one(
        {"visit_id": visit["visit_id"]},
        {"$set": {"lab_results_draft": results_draft}}
    )
    return res.matched_count > 0


def load_lab_tests_from_config():
    try:
        with open(os.path.join(os.path.dirname(__file__), "..", "..", "data", "labtests_config.json"), "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        logger.exception("Error loading lab tests from config")
        return []


def get_test_price(test_name, config_list):
    if not test_name: return 0
    for c in config_list:
        if c.get("test_name", "").lower() == test_name.lower():
            rates = c.get("rates", [])
            if rates:
                return rates[-1]
    return 0


def _find_test_config(test_name, config_list):
    """Find matching test configuration entry by test_name or test_id."""
    if not test_name:
        return None
    target = test_name.lower()
    return next(
        (ct for ct in config_list if ct.get("test_name", "").lower() == target or ct.get("test_id", "") == test_name),
        None,
    )


def _is_group_test(cfg):
    return bool(cfg and (cfg.get("sub_tests") or cfg.get("test_id", "").lower().startswith("group")))


def _iter_group_components(cfg, config_list):
    """Yield (component_name, ref_range) tuples for every member of a group test."""
    if cfg.get("sub_tests"):
        for st in cfg["sub_tests"]:
            sub_cfg = _find_test_config(st["name"], config_list)
            ref_range = (sub_cfg.get("reference_range") if sub_cfg else None) or st.get("reference_range") or ""
            yield st["name"], ref_range
        return

    match = re.search(r"\(([^)]+)\)", cfg.get("test_name", ""))
    legacy_names = [s.strip() for s in match.group(1).split(",")] if match else []
    for ln in legacy_names:
        sub_cfg = _find_test_config(ln, config_list)
        yield ln, (sub_cfg.get("reference_range") if sub_cfg else "") or ""


def _deduplicate_lab_tests(lab_tests, config_list):
    """Exclude standalone tests that are already covered by a prescribed group panel."""
    covered_names = set()
    for lt in lab_tests:
        cfg = _find_test_config(lt["lab_test"], config_list)
        if not _is_group_test(cfg):
            continue
        for comp_name, ref_range in _iter_group_components(cfg, config_list):
            covered_names.add(comp_name.lower())
            if "," in ref_range:
                for ref in ref_range.split(","):
                    covered_names.add(ref.strip().split(":")[0].lower())

    deduplicated = []
    for lt in lab_tests:
        cfg = _find_test_config(lt["lab_test"], config_list)
        if _is_group_test(cfg) or lt["lab_test"].lower() not in covered_names:
            deduplicated.append(lt)
    return deduplicated


def _validate_test_draft(test_name, config_list, draft):
    """Return an error string if required draft fields for a test are missing, else None."""
    cfg = _find_test_config(test_name, config_list)
    if _is_group_test(cfg):
        for comp_name, ref_range in _iter_group_components(cfg, config_list):
            if "," in ref_range:
                for ref in ref_range.split(","):
                    label = ref.strip().split(":")[0]
                    draft_key = f"{comp_name} - {label}"
                    if not draft.get(draft_key, {}).get("value", "").strip() and not draft.get(label, {}).get("value", "").strip():
                        return f"Missing value for sub-test parameter: {label}"
            elif not draft.get(comp_name, {}).get("value", "").strip():
                return f"Missing value for sub-test: {comp_name}"
        return None

    ref_range = (cfg.get("reference_range") or "") if cfg else ""
    if cfg and "," in ref_range:
        for ref in ref_range.split(","):
            label = ref.strip().split(":")[0]
            if not draft.get(label, {}).get("value", "").strip():
                return f"Missing value for parameter: {label}"
        return None

    if not draft.get(test_name, {}).get("value", "").strip():
        return f"Missing value for test: {test_name}"
    return None


def _collect_test_param_names(test_name, config_list):
    """Return lowercase draft parameter keys belonging to a test."""
    cfg = _find_test_config(test_name, config_list)
    params = set()
    if _is_group_test(cfg):
        for comp_name, ref_range in _iter_group_components(cfg, config_list):
            params.add(comp_name.lower())
            if "," in ref_range:
                for ref in ref_range.split(","):
                    label = ref.strip().split(":")[0].lower()
                    params.add(label)
                    params.add(f"{comp_name.lower()} - {label}")
    elif cfg and "," in (cfg.get("reference_range") or ""):
        for ref in cfg.get("reference_range", "").split(","):
            params.add(ref.strip().split(":")[0].lower())
    else:
        params.add(test_name.lower())
    return params


def validate_and_complete_lab_report(institute_id, visit_id):
    if visit_id:
        visit = visits.find_one({"visit_id": visit_id})
    else:
        visit = visits.find_one({"institute_id": institute_id}, sort=[("booked_at", -1)])

    if not visit:
        return False, "Visit not found"

    lab_tests = visit.get("lab_tests", [])
    if not lab_tests:
        return False, "No lab tests prescribed"

    uploaded_reports = visit.get("lab_reports", [])
    draft = visit.get("lab_results_draft", {})
    config_list = load_lab_tests_from_config()

    deduplicated_tests = _deduplicate_lab_tests(lab_tests, config_list)
    uploaded_test_names = {
        r.get("test_name", "").lower() for r in uploaded_reports if r.get("s3_key")
    }

    for lt in deduplicated_tests:
        if lt.get("status") in ("completed", "cancelled"):
            continue
        test_name = lt["lab_test"]
        if test_name.lower() in uploaded_test_names:
            continue
        error = _validate_test_draft(test_name, config_list, draft)
        if error:
            return False, error

    # Complete pending/in-progress tests while preserving any explicitly cancelled tests
    updated_lab_tests = []
    for lt in lab_tests:
        if isinstance(lt, dict):
            item = dict(lt)
            if item.get("status") != "cancelled":
                item["status"] = "completed"
            updated_lab_tests.append(item)

    visits.update_one(
        {"visit_id": visit["visit_id"]},
        {"$set": {"lab_tests": updated_lab_tests}}
    )

    if draft:
        for lt in deduplicated_tests:
            if lt.get("status") in ("completed", "cancelled"):
                continue
            test_name = lt["lab_test"]
            if test_name.lower() in uploaded_test_names:
                continue
            test_params = _collect_test_param_names(test_name, config_list)
            test_results = {p: val for p, val in draft.items() if p.lower() in test_params}
            if test_results:
                visits.update_one(
                    {"visit_id": visit["visit_id"]},
                    {"$push": {"lab_reports": {
                        "test_name": test_name,
                        "results": test_results,
                        "remarks": "",
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    }}}
                )

        visits.update_one(
            {"visit_id": visit["visit_id"]},
            {"$unset": {"lab_results_draft": ""}}
        )

    patients.update_one(
        {"institute_id": visit["institute_id"]},
        {"$set": {"workflow_status": "completed", "lab_status": "completed"}}
    )

    return True, "Lab report completed successfully"


def delete_lab_report(visit_id, s3_key, test_name):
    if not visit_id or not s3_key:
        return False
    try:
        vid = int(visit_id)
    except ValueError:
        vid = visit_id
    res = visits.update_one(
        {"visit_id": vid},
        {"$pull": {"lab_reports": {"s3_key": s3_key}}}
    )
    if res.modified_count <= 0:
        return False

    visit = visits.find_one({"visit_id": vid})
    if isinstance(visit, dict):
        remaining_reports = visit.get("lab_reports") or []
        target = (test_name or "").strip().lower()
        has_other_for_test = any(
            isinstance(r, dict) and str(r.get("test_name") or "").strip().lower() == target
            for r in remaining_reports
        )
        if target and not has_other_for_test:
            updated_tests = []
            reverted = False
            for lt in visit.get("lab_tests") or []:
                if isinstance(lt, dict):
                    item = dict(lt)
                    if str(item.get("lab_test") or "").strip().lower() == target and item.get("status") == "completed":
                        item["status"] = "pending"
                        reverted = True
                    updated_tests.append(item)
            if reverted:
                visits.update_one({"visit_id": vid}, {"$set": {"lab_tests": updated_tests}})
                if visit.get("institute_id"):
                    patients.update_one(
                        {"institute_id": visit["institute_id"]},
                        {"$set": {"workflow_status": "lab test pending", "lab_status": "pending"}},
                    )

    return True


