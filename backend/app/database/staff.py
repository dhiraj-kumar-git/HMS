from app.database.core import *
from app.database.auth import hash_password

def create_user(username, password, role, display_name, department=None, schedule=None):
    existing_user = users.find_one({"username": username})
    if not existing_user:
        hashed_password = hash_password(password)
        
        if display_name:
            display_name = display_name.title()
            
        user = User(
            username=username,
            password=hashed_password.decode('utf-8'),
            role=role,
            display_name=display_name or username,  # fallback to username
            department=department,
            schedule=schedule or []
        )
        users.insert_one(user.to_dict())
        return True
    return False  # User already exists

# Delete a user (Admin only)
def delete_user(username):
    result = users.delete_one({"username": username})
    return result.deleted_count > 0  # Return True if user was deleted

# Get all users (Admin only)
def get_all_users():
    return list(users.find({}, {"_id": 0, "password": 0}))  # Exclude password for security

def is_demo_doctor(doc):
    """Return True for placeholder/demo doctor accounts that should not appear on public rosters."""
    if not isinstance(doc, dict):
        return False
    username = str(doc.get("username") or "").strip().lower()
    return bool(doc.get("is_demo")) or username.startswith("demo_")


# Get all doctors (for receptionist selection & public portal)
def get_all_doctors(include_demo=False):
    docs = list(users.find({"role": "doctor"}, {"_id": 0, "password": 0}))
    if not include_demo:
        docs = [d for d in docs if not is_demo_doctor(d)]
    # Ensure legacy records always have schedule and department keys
    for d in docs:
        if "schedule" not in d:
            d["schedule"] = []
        if "department" not in d or d["department"] is None:
            d["department"] = ""
    return docs

# Update a doctor's schedule dynamically
def update_doctor_schedule(username, schedule_list):
    result = users.update_one(
        {"username": username, "role": "doctor"},
        {"$set": {"schedule": schedule_list}}
    )
    return result.matched_count > 0

# Get all patients (Admin only)

def get_doctors_name():
    doctors = db.users.find({"role": "doctor"})
    return {
        d["username"]: d.get("display_name", d["username"])
        for d in doctors
        if not is_demo_doctor(d)
    }

