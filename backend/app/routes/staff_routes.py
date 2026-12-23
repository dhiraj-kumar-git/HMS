from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
import database

staff_bp = Blueprint('staff', __name__)


# Get list of all users (Admin only)
@staff_bp.route('/api/users', methods=['GET'])
@jwt_required()
def get_users():
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403

    users_list = database.get_all_users()
    return jsonify(users_list), 200

# Get the display_name from the username
@staff_bp.route('/api/users/<username>', methods=['GET'])
@jwt_required()
def get_user(username):
    claims = get_jwt()
    if claims.get("role") != "admin" and get_jwt_identity() != username:
        return jsonify({"error": "Unauthorized"}), 403
    user = database.users.find_one({"username": username}, {"_id": 0, "password": 0})
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(user), 200

# Endpoint to fetch the list of doctors (accessible by receptionists and admins)
@staff_bp.route('/api/doctors', methods=['GET'])
@jwt_required()
def get_doctors():
    claims = get_jwt()
    if claims.get("role") not in ["receptionist", "admin"]:
        return jsonify({"error": "Unauthorized access"}), 403

    doctors = database.get_all_doctors()
    # Return a safe consistent subset that always includes department and schedule
    safe_docs = [{
        "username": d.get("username"),
        "display_name": d.get("display_name", d.get("username")),
        "department": d.get("department", ""),
        "schedule": d.get("schedule", [])
    } for d in doctors]
    return jsonify(safe_docs), 200

def _invalidate_public_doctors_cache():
    redis_client = getattr(database, "redis_client", None)
    if redis_client:
        redis_client.delete("public_doctors_list")


# Create a new user (Admin only)
@staff_bp.route('/api/create_user', methods=['POST'])
@jwt_required()
def create_user():
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}
    username = data.get("username")
    password = data.get("password")
    role = data.get("role")
    display_name = data.get("display_name")
    department = data.get("department")
    schedule = data.get("schedule", [])

    if not all([username, password, role, display_name]):
        return jsonify({"error": "Missing required fields"}), 400
    
    if role == "doctor":
        if not department:
            return jsonify({"error": "Department is required for doctors"}), 400
        if not schedule or len(schedule) == 0:
            return jsonify({"error": "Schedule is required for doctors"}), 400

    if database.create_user(username, password, role, display_name, department, schedule):
        if role == "doctor":
            _invalidate_public_doctors_cache()
        return jsonify({"message": "User created successfully"}), 201
    return jsonify({"error": "User already exists"}), 400

# Update a user's shift schedule (Admin only)
@staff_bp.route('/api/update_doctor/<username>', methods=['PUT'])
@jwt_required()
def update_doctor(username):
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        data = {}
    schedule = data.get("schedule")
    if schedule is None or not isinstance(schedule, list):
        return jsonify({"error": "Schedule is missing or invalid"}), 400

    if database.update_doctor_schedule(username, schedule):
        _invalidate_public_doctors_cache()
        return jsonify({"message": "Doctor schedule updated successfully"}), 200
    return jsonify({"error": "Failed to update or doctor not found"}), 404

# Delete a user (Admin only)
@staff_bp.route('/api/delete_user/<username>', methods=['DELETE'])
@jwt_required()
def delete_user(username):
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Unauthorized"}), 403

    if get_jwt_identity() == username:
        return jsonify({"error": "You cannot delete your own account."}), 400

    if database.delete_user(username):
        _invalidate_public_doctors_cache()
        return jsonify({"message": "User deleted successfully"}), 200
    return jsonify({"error": "User not found"}), 404

@staff_bp.route('/api/active_registrations', methods=['GET'])
@jwt_required()
def active_registrations():
    """
    Return only patients whose workflow_status is 'active' and bill_status is 'Pending'.
    Accessible by 'medical_store' role only.
    """
    claims = get_jwt()
    if claims.get("role") != "medical_store":
        return jsonify({"error": "Unauthorized"}), 403

    # Call the new database function:
    regs = database.get_active_pending_patients()
    return jsonify(regs), 200
