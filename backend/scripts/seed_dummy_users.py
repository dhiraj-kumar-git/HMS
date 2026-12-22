"""Standalone development script to seed default staff accounts.

Reads the initial password from the ``SEED_USER_PASSWORD`` environment variable,
``--password`` CLI flag, or an interactive prompt so no credential is hardcoded.
"""
import argparse
import getpass
import hashlib
import logging
import os
import sys

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from app.database.staff import create_user

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

DEFAULT_USERS = [
    {"username": "receptionist1", "role": "receptionist", "display_name": "Receptionist 1"},
    {
        "username": "doctor1",
        "role": "doctor",
        "display_name": "Dr. Doctor Name",
        "department": "Sample",
        "schedule": [
            {"duty_days": ["Wednesday"], "start_time": "06:00 PM", "end_time": "07:00 PM"},
            {"duty_days": ["Friday"], "start_time": "08:00 PM", "end_time": "09:00 PM"},
        ],
    },
    {"username": "medical_store1", "role": "medical_store", "display_name": "Medical Store"},
    {"username": "lab_staff1", "role": "lab_staff", "display_name": "Lab Staff"},
    {"username": "admin1", "role": "admin", "display_name": "Admin"},
]


def seed_dummy_users(password):
    """Create default staff accounts using the SHA-256 pre-hashed password expected by login."""
    if not password:
        raise ValueError("Seed password must not be empty.")
    sha256_pwd = hashlib.sha256(password.encode("utf-8")).hexdigest()
    for user in DEFAULT_USERS:
        created = create_user(
            user["username"],
            sha256_pwd,
            user["role"],
            user.get("display_name"),
            user.get("department"),
            user.get("schedule", []),
        )
        if created:
            logger.info("User %s created successfully.", user["username"])
        else:
            logger.info("User %s already exists.", user["username"])


def main():
    parser = argparse.ArgumentParser(description="Seed default HMS staff users.")
    parser.add_argument("--password", help="Initial password (or set SEED_USER_PASSWORD env var).")
    args = parser.parse_args()

    password = args.password or os.getenv("SEED_USER_PASSWORD") or getpass.getpass("Initial seed password: ")
    seed_dummy_users(password)


if __name__ == "__main__":
    main()
