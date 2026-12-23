import calendar
from datetime import datetime
import json
import logging
import math
import os
import re
import time
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
import database

logger = logging.getLogger(__name__)
inventory_bp = Blueprint('inventory', __name__)


@inventory_bp.route('/api/pay_bill', methods=['POST'])
@jwt_required()
def pay_bill_route():
    claims = get_jwt()
    if claims.get("role") != "medical_store":
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}
    institute_id = data.get("institute_id")
    visit_id = data.get("visit_id")
    payment_mode = data.get("payment_mode", "UPI")
    selected_labs = data.get("selected_labs")
    selected_medicines = data.get("selected_medicines")
    if not institute_id:
        return jsonify({"error": "Missing institute_id"}), 400

    result = database.pay_bill(institute_id, visit_id, payment_mode, selected_labs, selected_medicines)
    if result and result.get("success"):
        return jsonify({"message": "Bill paid successfully", "invoice_no": result.get("invoice_no")}), 200
    else:
        return jsonify({"error": (result or {}).get("error") or "Failed to pay bill"}), 400

@inventory_bp.route('/api/cancel_bill', methods=['POST'])
@jwt_required()
def cancel_bill_route():
    claims = get_jwt()
    if claims.get("role") != "medical_store":
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}
    institute_id = data.get("institute_id")
    visit_id = data.get("visit_id")
    if not institute_id:
        return jsonify({"error": "Missing institute_id"}), 400

    result = database.cancel_bill(institute_id, visit_id)
    if result and result.get("success"):
        return jsonify({"message": "Bill cancelled successfully"}), 200
    else:
        return jsonify({"error": (result or {}).get("error") or "Failed to cancel bill"}), 400

@inventory_bp.route('/api/medical_store/bills', methods=['GET'])
@jwt_required()
def get_bills_history():
    claims = get_jwt()
    if claims.get("role") != "medical_store":
        return jsonify({"error": "Unauthorized"}), 403

    try:
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 20))
        skip = (page - 1) * limit
        search_term = request.args.get('search', '')
        
        # parse dates
        start_date_str = request.args.get('start_date')
        end_date_str = request.args.get('end_date')
        start_date = None
        end_date = None
        
        # Handle ISO strings safely
        if start_date_str:
            start_date = datetime.fromisoformat(start_date_str.replace('Z', '+00:00'))
        if end_date_str:
            end_date = datetime.fromisoformat(end_date_str.replace('Z', '+00:00'))

        result = database.get_bill_history_patients(skip, limit, search_term, start_date, end_date)
        return jsonify(result), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@inventory_bp.route('/api/medical_store/bills/stats', methods=['GET'])
@jwt_required()
def get_bills_stats():
    claims = get_jwt()
    if claims.get("role") != "medical_store":
        return jsonify({"error": "Unauthorized"}), 403

    try:
        start_date_str = request.args.get('start_date')
        end_date_str = request.args.get('end_date')
        start_date = None
        end_date = None

        if start_date_str:
            start_date = datetime.fromisoformat(start_date_str.replace('Z', '+00:00'))
        if end_date_str:
            end_date = datetime.fromisoformat(end_date_str.replace('Z', '+00:00'))

        stats = database.get_bill_history_stats(start_date, end_date)
        return jsonify(stats), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400

# -------------------- INVENTORY ENDPOINTS --------------------

def _validate_expiry_date(raw):
    s = str(raw or "").strip()
    if not s:
        return None, "Expiry date is required"
    slash_match = re.match(r"^(\d{1,2})/(\d{2,4})$", s)
    if slash_match:
        month = int(slash_match.group(1))
        year = int(slash_match.group(2))
        if 1 <= month <= 12:
            calendar.monthrange(year + 2000 if year < 100 else year, month)
            return s, None
        return None, "Expiry date must be in MM/YY or YYYY-MM-DD format"
    if re.match(r"^\d{4}-\d{2}$", s):
        year, month = map(int, s.split("-"))
        if 1 <= month <= 12:
            return s, None
        return None, "Expiry date must be in MM/YY or YYYY-MM-DD format"
    try:
        datetime.fromisoformat(s)
        return s, None
    except ValueError:
        return None, "Expiry date must be in MM/YY or YYYY-MM-DD format"


def _validate_medicine_payload(data):
    if not isinstance(data, dict):
        return None, "Invalid JSON payload"

    item_name = str(data.get("item_name") or "").strip()
    if not item_name:
        return None, "Item name is required"

    batch_number = str(data.get("batch_number") or "").strip()
    if not batch_number:
        return None, "Batch number is required"

    expiry_date, exp_err = _validate_expiry_date(data.get("expiry_date"))
    if exp_err:
        return None, exp_err

    raw_qty = data.get("qty")
    if raw_qty is None or str(raw_qty).strip() == "":
        return None, "Quantity is required and must be 0 or greater"
    try:
        qty_float = float(raw_qty)
        if not math.isfinite(qty_float) or qty_float < 0 or not qty_float.is_integer():
            return None, "Quantity must be a non-negative integer"
        qty = int(qty_float)
    except (TypeError, ValueError):
        return None, "Quantity must be a non-negative integer"

    raw_rate = data.get("sale_rate")
    if raw_rate is None or str(raw_rate).strip() == "":
        return None, "Sale rate is required and must be greater than 0"
    try:
        sale_rate = float(raw_rate)
        if not math.isfinite(sale_rate) or sale_rate <= 0:
            return None, "Sale rate must be greater than 0"
    except (TypeError, ValueError):
        return None, "Sale rate must be greater than 0"

    cleaned = dict(data)
    cleaned["item_name"] = item_name
    cleaned["batch_number"] = batch_number
    cleaned["expiry_date"] = expiry_date
    cleaned["qty"] = qty
    cleaned["sale_rate"] = sale_rate

    for opt_num in ("gst_rate", "cess"):
        val = cleaned.get(opt_num)
        if val is not None and str(val).strip() != "":
            try:
                parsed = float(val)
                if not math.isfinite(parsed) or parsed < 0:
                    return None, f"{opt_num} must be a non-negative number"
                cleaned[opt_num] = parsed
            except (TypeError, ValueError):
                return None, f"{opt_num} must be a valid number"
        else:
            cleaned[opt_num] = None

    mfg_raw = cleaned.get("manufacture_date")
    if mfg_raw is not None and str(mfg_raw).strip() != "":
        try:
            datetime.fromisoformat(str(mfg_raw).strip())
            cleaned["manufacture_date"] = str(mfg_raw).strip()
        except ValueError:
            return None, "Manufacture date must be a valid ISO date"
    else:
        cleaned["manufacture_date"] = None

    return cleaned, None


# Endpoint for a medical_store user to add a new medicine item
@inventory_bp.route('/api/inventory/add', methods=['POST'])
@jwt_required()
def add_medicine_route():
    claims = get_jwt()
    if claims.get("role") != "medical_store":
        return jsonify({"error": "Unauthorized access"}), 403

    raw_data = request.get_json(silent=True)
    data, err = _validate_medicine_payload(raw_data)
    if err:
        return jsonify({"error": err}), 400

    # Call the add_medicine function passing along all the validated data.
    medicine_id = database.add_medicine(
        item_name=data.get("item_name"),
        unit=data.get("unit"),
        unit_detail=data.get("unit_detail"),
        item_no=data.get("item_no"),
        sale_rate=data.get("sale_rate"),
        hsn=data.get("hsn"),
        gst_rate=data.get("gst_rate"),
        cess=data.get("cess"),
        gst_category=data.get("gst_category"),
        nil_rated=data.get("nil_rated"),
        non_gst_item=data.get("non_gst_item"),
        for_web=data.get("for_web"),
        manufacturer=data.get("manufacturer"),
        location=data.get("location"),
        schedule=data.get("schedule"),
        main_image1=data.get("main_image1"),
        main_image2=data.get("main_image2"),
        detail=data.get("detail"),
        ean_bar_code=data.get("ean_bar_code"),
        no_med_rem=data.get("no_med_rem"),
        linked_item_store=data.get("linked_item_store"),
        qty=data.get("qty"),
        medicine_type=data.get("medicine_type"),
        manufacture_date=data.get("manufacture_date"),  # Expecting ISO formatted string if provided
        expiry_date=data.get("expiry_date"),            # Expecting MM/YY or YYYY-MM-DD if provided
        batch_number=data.get("batch_number"),
        storage_conditions=data.get("storage_conditions")
    )
    if medicine_id:
        return jsonify({"message": "Medicine added successfully", "medicine_id": medicine_id}), 201
    return jsonify({"error": "Failed to add medicine"}), 400

# Endpoint to fetch all inventory items (accessible by medical_store and admin)
@inventory_bp.route('/api/inventory', methods=['GET'])
@jwt_required()
def get_inventory_route():
    claims = get_jwt()
    if claims.get("role") not in ["medical_store", "admin"]:
        return jsonify({"error": "Unauthorized access"}), 403

    meds = database.get_inventory()
    return jsonify(meds), 200

# -------------------- Helper Function to Load Medicines from JSON Config --------------------
def load_medicines_from_config():
    try:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        config_path = os.path.join(base_dir, "..", "..", "data", "medicines_config.json")
        with open(config_path, "r", encoding="utf-8") as f:
            medicines = json.load(f)
        return medicines
    except Exception as e:
        logger.error("Error loading medicines from config: %s", e)
        return []

# -------------------- Dropdown Endpoints --------------------

# Endpoint to return medicines from the inventory.
@inventory_bp.route('/api/dropdown/medicines', methods=['GET'])
@jwt_required()
def dropdown_medicines():
    t0 = time.time()
    if database.redis_client:
        cached_md = database.redis_client.get("medicines_config")
        if cached_md:
            ms = (time.time() - t0) * 1000
            logger.debug("[REDIS CACHE] /dropdown/medicines served in %.3f ms", ms)
            return cached_md, 200, {'Content-Type': 'application/json'}

    medicines = load_medicines_from_config()
    
    if database.redis_client:
        database.redis_client.setex("medicines_config", 86400, json.dumps(medicines))

    return jsonify(medicines), 200


