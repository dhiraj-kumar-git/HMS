import calendar
import re
from datetime import datetime, timezone
from app.database.core import *
from app.database.lab import load_lab_tests_from_config, get_test_price

def get_bill_history_patients(skip=0, limit=20, search_term="", start_date=None, end_date=None):
    query = {}
    if search_term:
        # Escape user input so regex metacharacters ("(", "*", etc.) are matched literally, not parsed
        search_term = re.escape(search_term)
        query["$or"] = [
            {"institute_id": {"$regex": search_term, "$options": "i"}},
            {"patient_name": {"$regex": search_term, "$options": "i"}},
            {"invoice_no": {"$regex": search_term, "$options": "i"}}
        ]
    if start_date or end_date:
        query["payment_date"] = {}
        if start_date:
            query["payment_date"]["$gte"] = start_date
        if end_date:
            query["payment_date"]["$lte"] = end_date

    cursor = bills.find(query).sort("payment_date", -1).skip(skip).limit(limit)
    total_count = bills.count_documents(query)
    
    bill_list = []
    for doc in cursor:
        doc["_id"] = str(doc["_id"])
        # ensure payment_date is string
        if isinstance(doc.get("payment_date"), datetime):
            doc["payment_date"] = doc["payment_date"].isoformat()
        bill_list.append(doc)

    # Backfill uhid_no from patients for legacy bills created before uhid_no was stored on bill documents
    missing_ids = list({d.get("institute_id") for d in bill_list if d.get("institute_id") and not d.get("uhid_no")})
    if missing_ids:
        uhid_map = {
            p["institute_id"]: p["uhid_no"]
            for p in patients.find({"institute_id": {"$in": missing_ids}}, {"institute_id": 1, "uhid_no": 1})
            if p.get("uhid_no")
        }
        for doc in bill_list:
            if not doc.get("uhid_no") and doc.get("institute_id") in uhid_map:
                doc["uhid_no"] = uhid_map[doc["institute_id"]]

    return {
        "bills": bill_list,
        "total": total_count
    }


def get_bill_history_stats(start_date=None, end_date=None):
    query = {}
    if start_date or end_date:
        query["payment_date"] = {}
        if start_date:
            query["payment_date"]["$gte"] = start_date
        if end_date:
            query["payment_date"]["$lte"] = end_date

    pipeline = [
        {"$match": query},
        {"$group": {
            "_id": None,
            "total_revenue": {"$sum": "$total_amount"},
            "bill_count": {"$sum": 1}
        }}
    ]
    result = list(bills.aggregate(pipeline))
    if result:
        return {
            "total_revenue": result[0]["total_revenue"],
            "bill_count": result[0]["bill_count"]
        }
    return {"total_revenue": 0, "bill_count": 0}

# Authenticate user and return role if valid

def _resolve_sponsor_info(patient):
    """Return (patient_type, is_faculty_eligible, sponsor_name, sponsor_psrn, relation)."""
    p_type = patient.get("patient_type", "Student")
    is_faculty_eligible = p_type in ("Faculty", "Staff", "Dependant")
    if not is_faculty_eligible:
        return p_type, False, None, None, "Student"

    if p_type == "Dependant":
        sponsor_psrn = patient.get("primary_psrn_id")
        sponsor_name = None
        if sponsor_psrn:
            sponsor_doc = patients.find_one({"institute_id": sponsor_psrn})
            sponsor_name = sponsor_doc.get("name") if sponsor_doc else None
        return p_type, True, sponsor_name, sponsor_psrn, patient.get("relation", "Self")

    return p_type, True, patient.get("name"), patient.get("institute_id"), "Self"


def _build_lab_bill_items(lab_tests, selected_labs, config_list):
    """Build billed line items and selected test entries for prescribed lab tests."""
    billed_items = []
    final_lab_tests = []
    for i, t in enumerate(lab_tests):
        if i not in selected_labs:
            continue
        test_name = t.get("lab_test", "")
        gross = get_test_price(test_name, config_list)
        disc_perc = 50
        disc_amt = gross * disc_perc / 100
        amt = gross - disc_amt
        billed_items.append({
            "type": "lab_test",
            "name": test_name,
            "gross": gross,
            "discount": disc_perc,
            "discount_amount": round(disc_amt, 2),
            "cgst": 0.00,
            "sgst": 0.00,
            "amount": round(amt, 2),
            "item_total": round(amt, 2),
        })
        final_lab_tests.append(t)
    return billed_items, final_lab_tests


def _build_medicine_bill_items(medicines, selected_medicines, fallback_visit_id):
    """Build billed line items and normalized medicine dicts for prescribed medicines."""
    from app.database.patients import get_stable_medicine_details

    billed_items = []
    final_medicines = []
    for item in selected_medicines:
        if isinstance(item, dict):
            m_dict = dict(item)
        else:
            idx_val = int(item)
            if idx_val >= len(medicines):
                continue
            p = medicines[idx_val]
            m_dict = dict(p) if isinstance(p, dict) else {"drug": p}

        med_name = m_dict.get("drug") or m_dict.get("note") or ""
        qty_str = m_dict.get("quantity") or "1"
        try:
            quantity = float(qty_str) if qty_str else 1.0
        except ValueError:
            quantity = 1.0

        rate = m_dict.get("sale_rate")
        gst_rate = m_dict.get("gst_rate")
        batch = m_dict.get("batch_number")
        expiry = m_dict.get("expiry_date")
        if rate is None or gst_rate is None or batch is None or expiry is None:
            rate, gst_rate, batch, expiry = get_stable_medicine_details(fallback_visit_id, med_name)

        # Round gross and tax halves first so item_total matches amount + cgst + sgst on printed receipts.
        gross = round(rate * quantity, 2)
        gst_amount = gross * (gst_rate / 100.0)
        cgst = round(gst_amount / 2.0, 2)
        sgst = round(gst_amount / 2.0, 2)
        item_total = round(gross + cgst + sgst, 2)

        billed_items.append({
            "type": "medicine",
            "name": med_name,
            "rate": rate,
            "quantity": int(quantity) if quantity.is_integer() else quantity,
            "gross": gross,
            "discount": 0,
            "discount_amount": 0.00,
            "cgst": cgst,
            "sgst": sgst,
            "amount": gross,
            "item_total": item_total,
            "batch": batch,
            "expiry": expiry,
        })
        m_dict.update(quantity=quantity, sale_rate=rate, gst_rate=gst_rate, batch_number=batch, expiry_date=expiry)
        final_medicines.append(m_dict)
    return billed_items, final_medicines


def _build_bill_document(patient, items, category, invoice_no, now, sponsor_info, payment_mode, doctor_name):
    """Create a single bill document with rounding and reimbursement calculation."""
    p_type, is_faculty_eligible, sponsor_name, sponsor_psrn, relation = sponsor_info
    total_unrounded = sum(item["item_total"] for item in items)
    total_rounded = round(total_unrounded)
    round_off = round(total_rounded - total_unrounded, 2)
    if is_faculty_eligible:
        reimbursed = round(total_unrounded * 0.90, 2)
        self_paid = round(total_rounded - reimbursed, 2)
    else:
        reimbursed = 0.00
        self_paid = float(total_rounded)

    return {
        "invoice_no": invoice_no,
        "payment_date": now,
        "institute_id": patient.get("institute_id"),
        "uhid_no": patient.get("uhid_no"),
        "patient_name": patient.get("name"),
        "patient_type": p_type,
        "age": patient.get("date_of_birth"),
        "gender": patient.get("gender"),
        "items": items,
        "unrounded_total": round(total_unrounded, 2),
        "round_off": round_off,
        "total_amount": total_rounded,
        "reimbursed_amount": reimbursed,
        "self_paid_amount": self_paid,
        "sponsor_name": sponsor_name,
        "sponsor_psrn": sponsor_psrn,
        "relation": relation,
        "payment_mode": payment_mode,
        "doctor_name": doctor_name,
        "bill_category": category,
    }


def _insert_bills_with_retry(bill_docs_to_insert, now, today_start, initial_count):
    """Insert bill documents with retry if concurrent payments collide on invoice_no."""
    date_part = now.strftime('%Y%m%d')
    count = initial_count
    for attempt in range(10):
        for i, doc in enumerate(bill_docs_to_insert):
            doc["invoice_no"] = f"INV-{date_part}-{(count + i + 1):04d}"
        invoice_no = ", ".join(d["invoice_no"] for d in bill_docs_to_insert)
        inserted = []
        try:
            for doc in bill_docs_to_insert:
                bills.insert_one(doc)
                inserted.append(doc["invoice_no"])
            return invoice_no
        except DuplicateKeyError:
            for inv_no in inserted:
                bills.delete_one({"invoice_no": inv_no})
            for doc in bill_docs_to_insert:
                doc.pop("_id", None)
            if attempt == 9:
                raise RuntimeError("Could not allocate a unique invoice number")
            count = bills.count_documents({"payment_date": {"$gte": today_start}}) + attempt + 1
    raise RuntimeError("Could not allocate a unique invoice number")


def _decrement_medicine_stock(billed_med_items):
    """Best-effort atomic decrement of inventory quantities for billed medicines."""
    for item in billed_med_items:
        med_name = item.get("name")
        qty_sold = item.get("quantity") or 0
        if not med_name or qty_sold <= 0:
            continue
        batch = item.get("batch")
        med_doc = None
        if batch:
            med_doc = inventory.find_one({"item_name": med_name, "batch_number": batch})
        if not isinstance(med_doc, dict):
            med_doc = inventory.find_one({"item_name": med_name})
        if not isinstance(med_doc, dict):
            continue
        current_qty = med_doc.get("qty")
        if not isinstance(current_qty, (int, float)) or current_qty <= 0:
            continue
        deduct = min(float(current_qty), float(qty_sold))
        if deduct <= 0:
            continue
        inc_val = -int(deduct) if isinstance(current_qty, int) and deduct.is_integer() else -deduct
        inventory.update_one(
            {"_id": med_doc["_id"], "qty": {"$gte": deduct}},
            {"$inc": {"qty": inc_val}},
        )


def pay_bill(institute_id, visit_id=None, payment_mode="UPI", selected_labs=None, selected_medicines=None):
    if institute_id:
        institute_id = institute_id.upper()
    patient = patients.find_one({"institute_id": institute_id})
    if not patient:
        return {"success": False, "error": "Patient not found"}

    sponsor_info = _resolve_sponsor_info(patient)
    config_list = load_lab_tests_from_config()

    visit = visits.find_one({"visit_id": visit_id}) if visit_id else visits.find_one({"institute_id": institute_id}, sort=[("booked_at", -1)])

    # Guard against double payment (e.g. double-click or two cashiers) creating duplicate bills
    if visit and visit.get("invoice_no"):
        return {"success": False, "error": "Bill already paid for this visit"}

    visit_doc = visit or {}
    doctor_name = visit_doc.get("doctor_name", visit_doc.get("doctor_username", ""))
    lab_tests = visit_doc.get("lab_tests", [])
    medicines = visit_doc.get("prescriptions", [])

    if selected_labs is None:
        selected_labs = list(range(len(lab_tests)))
    if selected_medicines is None:
        selected_medicines = list(range(len(medicines)))

    lab_items, final_lab_tests = _build_lab_bill_items(lab_tests, selected_labs, config_list)
    med_items, final_medicines = _build_medicine_bill_items(
        medicines, selected_medicines, visit_id or (visit.get("visit_id") if visit else None)
    )

    if not lab_items and not med_items:
        return {"success": False, "error": "Select at least one medicine or lab test to bill"}

    now = datetime.now(timezone.utc)
    now_ist = now.astimezone(IST)
    today_start = now_ist.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
    count = bills.count_documents({"payment_date": {"$gte": today_start}})

    bill_docs_to_insert = []
    if med_items and lab_items:
        bill_docs_to_insert.append(_build_bill_document(
            patient, med_items, "medicine", f"INV-{now_ist.strftime('%Y%m%d')}-{(count + 1):04d}",
            now, sponsor_info, payment_mode, doctor_name,
        ))
        bill_docs_to_insert.append(_build_bill_document(
            patient, lab_items, "lab_test", f"INV-{now_ist.strftime('%Y%m%d')}-{(count + 2):04d}",
            now, sponsor_info, payment_mode, doctor_name,
        ))
    else:
        category = "medicine" if med_items else "lab_test"
        bill_docs_to_insert.append(_build_bill_document(
            patient, med_items or lab_items, category, f"INV-{now_ist.strftime('%Y%m%d')}-{(count + 1):04d}",
            now, sponsor_info, payment_mode, doctor_name,
        ))

    total_rounded = sum(doc["total_amount"] for doc in bill_docs_to_insert)

    # Atomically claim the visit so two simultaneous payments cannot both proceed
    claimed_visit_id = None
    if visit:
        claim = visits.update_one(
            {"visit_id": visit["visit_id"], "invoice_no": {"$exists": False}, "billing_lock": {"$ne": True}},
            {"$set": {"billing_lock": True}}
        )
        if claim.matched_count == 0:
            return {"success": False, "error": "Bill already paid for this visit"}
        claimed_visit_id = visit["visit_id"]

    try:
        invoice_no = _insert_bills_with_retry(bill_docs_to_insert, now_ist, today_start, count)
        if med_items:
            _decrement_medicine_stock(med_items)

        has_labs = len(final_lab_tests) > 0
        current_workflow = patient.get("workflow_status", "active")
        if current_workflow == "consultation":
            new_workflow = "consultation"
        else:
            new_workflow = "lab test pending" if has_labs else "completed"

        lab_status = "pending" if has_labs else patient.get("lab_status", "none")

        patients.update_one(
            {"institute_id": institute_id},
            {"$set": {
                "bill_status": "paid",
                "workflow_status": new_workflow,
                "lab_status": lab_status,
                "invoice_no": invoice_no,
                "payment_date": now,
                "lab_tests": final_lab_tests,
                "prescriptions": final_medicines
            }}
        )

        if visit:
            visits.update_one(
                {"visit_id": visit["visit_id"]},
                {"$set": {
                    "invoice_no": invoice_no,
                    "lab_tests": final_lab_tests,
                    "prescription_details": final_medicines
                }, "$unset": {"billing_lock": ""}}
            )

        returned_bill = bill_docs_to_insert if len(bill_docs_to_insert) > 1 else bill_docs_to_insert[0]
        return {"success": True, "invoice_no": invoice_no, "total_amount": total_rounded, "bill": returned_bill}
    except Exception:
        if claimed_visit_id:
            # Release the claim so the payment can be retried
            visits.update_one({"visit_id": claimed_visit_id}, {"$unset": {"billing_lock": ""}})
        raise


def cancel_bill(institute_id, visit_id=None):
    if institute_id:
        institute_id = institute_id.upper()
    patient = patients.find_one({"institute_id": institute_id})
    if not patient:
        return {"success": False, "error": "Patient not found"}

    if visit_id:
        visit = visits.find_one({"visit_id": visit_id})
    else:
        visit = visits.find_one({"institute_id": institute_id}, sort=[("booked_at", -1)])

    if visit and visit.get("invoice_no"):
        return {"success": False, "error": "Cannot cancel an already paid bill"}
        
    other_active = 0
    if visit:
        other_active = visits.count_documents({
            "institute_id": institute_id,
            "visit_id": {"$ne": visit["visit_id"]},
            "status": {"$in": ["upcoming", "booked", "confirmed", "checked_in", "consultation"]},
        })

    if not (isinstance(other_active, int) and other_active > 0):
        patients.update_one(
            {"institute_id": institute_id},
            {"$set": {
                "bill_status": "cancelled",
                "workflow_status": "completed",
                "lab_status": "cancelled",
            }}
        )

    if visit:
        updated_lab_tests = visit.get("lab_tests", [])
        for lt in updated_lab_tests:
            if lt.get("status") == "pending":
                lt["status"] = "cancelled"

        visits.update_one(
            {"visit_id": visit["visit_id"]},
            {"$set": {
                "status": "cancelled",
                "lab_tests": updated_lab_tests
            }}
        )

    return {"success": True}

# ---- INVENTORY MANAGEMENT FUNCTIONS ----

# Generate a unique medicine ID (e.g., MED0001)
def generate_medicine_id():
    count = inventory.count_documents({})
    candidate = count + 1
    # Count-based IDs collide after deletions or concurrent adds; skip any ID already in use
    while isinstance(inventory.find_one({"medicine_id": f"MED{str(candidate).zfill(4)}"}), dict):
        candidate += 1
    return f"MED{str(candidate).zfill(4)}"

def _parse_optional_iso_date(raw):
    if raw is None or raw == "":
        return None
    if isinstance(raw, datetime):
        return raw
    return datetime.fromisoformat(str(raw).strip())


def _parse_expiry_date(raw):
    if raw is None or raw == "":
        return None
    if isinstance(raw, datetime):
        return raw
    s = str(raw).strip()
    slash_match = re.match(r"^(\d{1,2})/(\d{2,4})$", s)
    if slash_match:
        month = int(slash_match.group(1))
        year = int(slash_match.group(2))
        if year < 100:
            year += 2000
        if not 1 <= month <= 12:
            raise ValueError(f"Invalid expiry month: {s}")
        last_day = calendar.monthrange(year, month)[1]
        return datetime(year, month, last_day, 23, 59, 59, tzinfo=timezone.utc)
    if re.match(r"^\d{4}-\d{2}$", s):
        year, month = map(int, s.split("-"))
        if not 1 <= month <= 12:
            raise ValueError(f"Invalid expiry month: {s}")
        last_day = calendar.monthrange(year, month)[1]
        return datetime(year, month, last_day, 23, 59, 59, tzinfo=timezone.utc)
    return datetime.fromisoformat(s)


def _to_optional_float(val):
    if val is None or val == "":
        return None
    return float(val)


def _to_optional_int(val):
    if val is None or val == "":
        return None
    return int(float(val))


# Add a new medicine to the inventory.
def add_medicine(
    item_name=None,
    unit=None,
    unit_detail=None,
    item_no=None,
    sale_rate=None,
    hsn=None,
    gst_rate=None,
    cess=None,
    gst_category=None,
    nil_rated=None,
    non_gst_item=None,
    for_web=None,
    manufacturer=None,
    location=None,
    schedule=None,
    main_image1=None,
    main_image2=None,
    detail=None,
    ean_bar_code=None,
    no_med_rem=None,
    linked_item_store=None,
    qty=None,
    medicine_type=None,
    manufacture_date=None,
    expiry_date=None,
    batch_number=None,
    storage_conditions=None
):
    medicine_id = generate_medicine_id()
    # Convert manufacture_date and expiry_date from string to datetime if provided
    m_date = _parse_optional_iso_date(manufacture_date)
    e_date = _parse_expiry_date(expiry_date)
    medicine = Medicine(
        medicine_id=medicine_id,
        item_name=item_name,
        unit=unit,
        unit_detail=unit_detail,
        item_no=item_no,
        sale_rate=_to_optional_float(sale_rate),
        hsn=hsn,
        gst_rate=_to_optional_float(gst_rate),
        cess=_to_optional_float(cess),
        gst_category=gst_category,
        nil_rated=nil_rated,
        non_gst_item=non_gst_item,
        for_web=for_web,
        manufacturer=manufacturer,
        location=location,
        schedule=schedule,
        main_image1=main_image1,
        main_image2=main_image2,
        detail=detail,
        ean_bar_code=ean_bar_code,
        no_med_rem=no_med_rem,
        linked_item_store=linked_item_store,
        qty=_to_optional_int(qty),
        medicine_type=medicine_type,
        manufacture_date=m_date,
        expiry_date=e_date,
        batch_number=batch_number,
        storage_conditions=storage_conditions
    )
    for attempt in range(5):
        doc = medicine.to_dict()
        doc["medicine_id"] = medicine_id
        try:
            inventory.insert_one(doc)
            return medicine_id
        except DuplicateKeyError:
            if attempt == 4:
                raise
            medicine_id = generate_medicine_id()
    return medicine_id

# Retrieve all inventory items
def get_inventory():
    return list(inventory.find({}, {"_id": 0}))

