import pytest
import bcrypt
from unittest.mock import MagicMock
from app.database.auth import hash_password, check_password, authenticate_user, start_session, end_session
import app.database.auth as auth_db

def test_hash_password():
    pwd = "secretpassword"
    hashed = hash_password(pwd)
    assert hashed != pwd.encode('utf-8')
    assert check_password(pwd, hashed)

def test_check_password_wrong():
    pwd = "secretpassword"
    hashed = hash_password(pwd)
    assert not check_password("wrongpassword", hashed)

def test_authenticate_user_success(mocker):
    # Mock users collection
    mock_users = mocker.patch.object(auth_db, 'users')
    
    # Create a real hash so check_password passes
    pwd = "my_secure_password"
    hashed = hash_password(pwd).decode('utf-8')
    
    mock_users.find_one.return_value = {
        "username": "admin_user",
        "password": hashed,
        "role": "admin"
    }
    
    result = authenticate_user("admin_user", pwd)
    assert result is not None
    assert result["username"] == "admin_user"
    assert result["role"] == "admin"
    mock_users.find_one.assert_called_once_with({"username": "admin_user"})

def test_authenticate_user_not_found(mocker):
    mock_users = mocker.patch.object(auth_db, 'users')
    mock_users.find_one.return_value = None
    
    result = authenticate_user("unknown", "pwd")
    assert result is None

def test_authenticate_user_wrong_password(mocker):
    mock_users = mocker.patch.object(auth_db, 'users')
    pwd = "my_secure_password"
    hashed = hash_password(pwd).decode('utf-8')
    
    mock_users.find_one.return_value = {
        "username": "admin_user",
        "password": hashed,
        "role": "admin"
    }
    
    result = authenticate_user("admin_user", "wrong_pwd")
    assert result is None

def test_start_session(mocker):
    mock_sessions = mocker.patch.object(auth_db, 'sessions')
    
    start_session("admin_user", "session123")
    
    mock_sessions.insert_one.assert_called_once()
    called_args = mock_sessions.insert_one.call_args[0][0]
    assert called_args["username"] == "admin_user"
    assert called_args["session_id"] == "session123"
    assert called_args["active"] is True
    assert "login_time" in called_args
    from datetime import datetime
    assert isinstance(called_args["login_time"], datetime)

def test_end_session_success(mocker):
    mock_sessions = mocker.patch.object(auth_db, 'sessions')
    mock_sessions.update_one.return_value.modified_count = 1
    
    result = end_session("admin_user", "session123", jti="fake_jti", exp=9999999999)
    
    assert result is True
    mock_sessions.update_one.assert_called_once()

def test_end_session_not_found(mocker):
    mock_sessions = mocker.patch.object(auth_db, 'sessions')
    mock_sessions.update_one.return_value.modified_count = 0
    
    result = end_session("admin_user", "session123")
    
    assert result is False
    mock_sessions.update_one.assert_called_once()


def test_end_all_sessions(mocker):
    mock_sessions = mocker.patch.object(auth_db, "sessions")
    mock_sessions.update_many.return_value.modified_count = 2
    assert auth_db.end_all_sessions("admin_user") == 2
    mock_sessions.update_many.assert_called_once()


def test_store_and_verify_registration_otp_success(mocker):
    from datetime import datetime, timedelta, timezone
    mock_otps = mocker.patch.object(auth_db, "registration_otps")
    assert auth_db.store_registration_otp("Staff@BITS.edu ", "4321") is True
    assert mock_otps.update_one.call_args[0][0] == {"email": "staff@bits.edu"}

    mock_otps.find_one.return_value = {
        "email": "staff@bits.edu",
        "otp": "4321",
        "attempts": 0,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    ok, msg, code = auth_db.verify_registration_otp("Staff@BITS.edu", "4321")
    assert (ok, code) == (True, 200)
    mock_otps.delete_one.assert_called_once_with({"email": "staff@bits.edu"})


def test_verify_registration_otp_expired_invalid_and_lockout(mocker):
    from datetime import datetime, timedelta, timezone
    mock_otps = mocker.patch.object(auth_db, "registration_otps")

    mock_otps.find_one.return_value = {
        "email": "a@b.com",
        "otp": "1234",
        "attempts": 0,
        "expires_at": datetime.now(timezone.utc) - timedelta(seconds=1),
    }
    ok, _, code = auth_db.verify_registration_otp("a@b.com", "1234")
    assert (ok, code) == (False, 400)

    mock_otps.find_one.return_value = {
        "email": "a@b.com",
        "otp": "1234",
        "attempts": 1,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    ok, _, code = auth_db.verify_registration_otp("a@b.com", "9999")
    assert (ok, code) == (False, 400)
    mock_otps.update_one.assert_called_once_with({"email": "a@b.com"}, {"$inc": {"attempts": 1}})

    mock_otps.find_one.return_value = {
        "email": "a@b.com",
        "otp": "1234",
        "attempts": auth_db.MAX_REGISTRATION_OTP_ATTEMPTS - 1,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    ok, _, code = auth_db.verify_registration_otp("a@b.com", "9999")
    assert (ok, code) == (False, 429)
