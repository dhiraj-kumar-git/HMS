"""Server-side proof that a portal visitor has passed an email OTP.

  * Family token: issued when a patient verifies their OTP. Needed to view or change their family's
    records and to book an appointment from the portal.
  * Registration token: issued when a new staff member verifies their email. Needed to register.

Reception staff use their normal login (Authorization header) instead, without any patient OTP.

These tokens are deliberately not login JWTs: each kind is signed with its own salt and sent in its own
header, so neither can stand in for the other or be accepted by the @jwt_required() staff endpoints.
"""
from flask import current_app, jsonify, request
from flask_jwt_extended import get_jwt, verify_jwt_in_request
from itsdangerous import BadData, URLSafeTimedSerializer

FAMILY_TOKEN_HEADER = "X-Family-Token"
FAMILY_TOKEN_MAX_AGE = 30 * 60  # seconds
REGISTRATION_TOKEN_HEADER = "X-Registration-Token"
REGISTRATION_TOKEN_MAX_AGE = 30 * 60  # seconds
FAMILY_STAFF_ROLES = {"receptionist", "admin"}


def _normalize(member_id):
    return str(member_id or "").upper()


def _normalize_email(email):
    return str(email or "").strip().lower()


def _serializer(salt="hms-family-access"):
    return URLSafeTimedSerializer(current_app.config["JWT_SECRET_KEY"], salt=salt)


def _registration_serializer():
    return _serializer("hms-staff-registration")


def _read_token(serializer, header, max_age):
    token = request.headers.get(header)
    if not token:
        return None
    try:
        return serializer.loads(token, max_age=max_age)
    except BadData:  # tampered with, malformed or expired
        return None


def _verification_required(message):
    # 403 rather than 401: the frontend treats any 401 as an expired staff login and signs the user out.
    return jsonify({"error": message, "verification_required": True}), 403


def issue_family_token(patient):
    """Token for a patient who has just verified their OTP, limited to that patient's own family."""
    member = _normalize(patient.get("institute_id"))
    if not member:
        return None
    return _serializer().dumps({"member": member, "family": _normalize(patient.get("psrn_id")) or member})


def _read_family_token():
    return _read_token(_serializer(), FAMILY_TOKEN_HEADER, FAMILY_TOKEN_MAX_AGE)


def _is_reception_staff():
    """True for a valid reception login. An expired or revoked login raises, giving the usual 401."""
    if not request.headers.get("Authorization"):
        return False
    verify_jwt_in_request()
    return get_jwt().get("role") in FAMILY_STAFF_ROLES


def check_family_access(family_id, manage=False):
    """Return None when the caller may access this family, otherwise the error response to send.

    Any verified member may view their family; only the primary member (or reception) may change it.
    """
    family_id = _normalize(family_id)
    access = _read_family_token()
    if access and family_id:
        if manage and family_id == access["family"] and access["member"] != access["family"]:
            return jsonify({"error": "Only the primary staff member can change family details."}), 403
        if family_id == access["family"] or (not manage and family_id == access["member"]):
            return None

    if _is_reception_staff():
        return None

    return _verification_required("Please verify your identity with an OTP to access these family details.")


def check_booking_access(institute_id, patient):
    """Return None when the caller verified an OTP as this patient or as a member of the same family."""
    access = _read_family_token()
    institute_id = _normalize(institute_id)
    if access and institute_id:
        family_id = _normalize(patient.get("psrn_id")) or institute_id
        if institute_id == access["member"] or family_id == access["family"]:
            return None
    return _verification_required("Please verify your identity with an OTP to book an appointment.")


def issue_registration_token(email):
    """Token for someone who has just proved they can read this email address."""
    return _registration_serializer().dumps({"email": _normalize_email(email)})


def check_registration_access(email):
    """Return None for reception staff, or when this same email address was verified by OTP."""
    access = _read_token(_registration_serializer(), REGISTRATION_TOKEN_HEADER, REGISTRATION_TOKEN_MAX_AGE)
    if access and _normalize_email(email) and access["email"] == _normalize_email(email):
        return None
    if _is_reception_staff():
        return None
    return _verification_required("Please verify your email address with an OTP to register.")
