import secrets
from app.database.core import *

# Function to hash passwords
def hash_password(password):
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt)

# Function to check password
def check_password(password, hashed_password):
    return bcrypt.checkpw(password.encode('utf-8'), hashed_password)

# Create a new user (Receptionist, Doctor, Medical Store, Lab Staff, Admin)
def authenticate_user(username, password):
    user = users.find_one({"username": username})
    if user and check_password(password, user["password"].encode('utf-8')):
        return {"username": user["username"], "role": user["role"]}
    return None

# Start a session for a user (supports multiple active logins)
def start_session(username, session_id):
    session_data = {
        "username": username,
        "session_id": session_id,
        "login_time": datetime.now(timezone.utc),
        "active": True
    }
    sessions.insert_one(session_data)


def end_all_sessions(username):
    """Mark all active MongoDB sessions for a user inactive (e.g. after password change)."""
    result = sessions.update_many(
        {"username": username, "active": True},
        {"$set": {"active": False, "logout_time": datetime.now(timezone.utc).isoformat()}},
    )
    return result.modified_count

# End a session for a specific user
def end_session(username, session_id, jti=None, exp=None):
    result = sessions.update_one(
        {"username": username, "session_id": session_id, "active": True},
        {"$set": {"active": False, "logout_time": datetime.now(timezone.utc).isoformat()}}
    )
    return result.modified_count > 0  # Return True if session was updated


MAX_REGISTRATION_OTP_ATTEMPTS = 5


def store_registration_otp(email, otp, ttl_seconds=300):
    """Store or replace a short-lived staff registration OTP in MongoDB."""
    norm_email = str(email or "").strip().lower()
    if not norm_email:
        return False
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
    registration_otps.update_one(
        {"email": norm_email},
        {"$set": {"email": norm_email, "otp": str(otp), "attempts": 0, "expires_at": expires_at}},
        upsert=True,
    )
    return True


def verify_registration_otp(email, user_otp):
    """Verify a staff registration OTP in MongoDB with expiry and brute-force attempt limiting."""
    norm_email = str(email or "").strip().lower()
    record = registration_otps.find_one({"email": norm_email})
    if not record or not record.get("otp"):
        return False, "OTP expired or not found. Please request a new one.", 400

    expires_at = record.get("expires_at")
    if isinstance(expires_at, datetime):
        exp_aware = expires_at if expires_at.tzinfo else expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > exp_aware:
            registration_otps.delete_one({"email": norm_email})
            return False, "OTP expired or not found. Please request a new one.", 400

    attempts = record.get("attempts", 0)
    next_attempts = (attempts + 1) if isinstance(attempts, int) else 1
    if next_attempts > MAX_REGISTRATION_OTP_ATTEMPTS:
        registration_otps.delete_one({"email": norm_email})
        return False, "Too many invalid attempts. Please request a new OTP.", 429

    if secrets.compare_digest(str(record.get("otp")), str(user_otp)):
        registration_otps.delete_one({"email": norm_email})
        return True, "OTP verified successfully", 200

    registration_otps.update_one({"email": norm_email}, {"$inc": {"attempts": 1}})
    if next_attempts >= MAX_REGISTRATION_OTP_ATTEMPTS:
        registration_otps.delete_one({"email": norm_email})
        return False, "Too many invalid attempts. Please request a new OTP.", 429
    return False, "Invalid OTP", 400


# Register a new patient
