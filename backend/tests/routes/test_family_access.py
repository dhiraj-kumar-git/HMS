"""Family records: reception login or an OTP family token, and nothing else."""
import pytest
from flask_jwt_extended import create_access_token
from itsdangerous import URLSafeTimedSerializer

from app import family_access

PRIMARY = {"institute_id": "P123", "psrn_id": "P123"}
CHILD = {"institute_id": "P123-SON1", "psrn_id": "P123"}
OUTSIDER = {"institute_id": "P999", "psrn_id": "P999"}


@pytest.fixture(autouse=True)
def db(mocker):
    return {
        "family": mocker.patch("database.get_family_by_psrn", side_effect=lambda _: [dict(PRIMARY), dict(CHILD)]),
        "psrn": mocker.patch("database.get_dependant_psrn", return_value="P123"),
        "update": mocker.patch("database.update_dependant", return_value=True),
        "delete": mocker.patch("database.delete_dependant", return_value=True),
        "register": mocker.patch("database.register_patient", return_value="P123-SON2"),
    }


@pytest.fixture
def token_for(app):
    def make(patient):
        with app.app_context():
            return {"X-Family-Token": family_access.issue_family_token(patient)}
    return make


@pytest.fixture
def login_as(app):
    def make(role):
        with app.app_context():
            return {"Authorization": f"Bearer {create_access_token(identity='u', additional_claims={'role': role})}"}
    return make


def call(client, action, headers=None, psrn="P123"):
    if action == "view":
        return client.get(f"/api/family/{psrn}", headers=headers)
    if action == "add":
        return client.post("/api/public/add_dependant", headers=headers,
                           json={"psrn_id": psrn, "dependant": {"name": "New", "relation": "Son"}})
    if action == "edit":
        return client.put("/api/family/dependant/P123-SON1", headers=headers, json={"name": "X"})
    return client.delete("/api/family/dependant/P123-SON1", headers=headers)


ACTIONS = ["view", "add", "edit", "delete"]
CHANGES = ["add", "edit", "delete"]


def assert_untouched(db):
    db["update"].assert_not_called()
    db["delete"].assert_not_called()
    db["register"].assert_not_called()


@pytest.mark.parametrize("action", ACTIONS)
def test_anonymous_is_refused(client, db, action):
    res = call(client, action)
    assert res.status_code == 403 and res.json["verification_required"] is True
    db["family"].assert_not_called()
    assert_untouched(db)


@pytest.mark.parametrize("action", ACTIONS)
@pytest.mark.parametrize("role", ["receptionist", "admin"])
def test_reception_needs_no_otp(client, login_as, role, action):
    assert call(client, action, login_as(role)).status_code in (200, 201)


@pytest.mark.parametrize("action", ACTIONS)
def test_other_staff_roles_are_refused(client, db, login_as, action):
    assert call(client, action, login_as("doctor")).status_code == 403
    assert_untouched(db)


@pytest.mark.parametrize("action", ACTIONS)
def test_revoked_login_gets_401(client, db, mocker, app, action):
    mocker.patch("database.sessions.find_one", return_value={"active": False})
    with app.app_context():
        jwt = create_access_token(identity="r", additional_claims={"role": "receptionist", "session_id": "s"})
    assert call(client, action, {"Authorization": f"Bearer {jwt}"}).status_code == 401
    assert_untouched(db)


@pytest.mark.parametrize("action", ACTIONS)
def test_primary_member_manages_own_family(client, token_for, action):
    assert call(client, action, token_for(PRIMARY)).status_code in (200, 201)


@pytest.mark.parametrize("action", ACTIONS)
def test_token_does_not_open_another_family(client, db, token_for, action):
    res = call(client, action, token_for(OUTSIDER))
    assert res.status_code == 403 and res.json["verification_required"] is True
    assert_untouched(db)


def test_dependant_may_view_family(client, token_for):
    assert call(client, "view", token_for(CHILD)).status_code == 200
    assert call(client, "view", token_for(CHILD), psrn="P123-SON1").status_code == 200


@pytest.mark.parametrize("action", CHANGES)
def test_dependant_may_not_change_family(client, db, token_for, action):
    res = call(client, action, token_for(CHILD))
    assert res.status_code == 403
    assert "primary staff member" in res.json["error"] and "verification_required" not in res.json
    assert_untouched(db)


@pytest.mark.parametrize("action", ACTIONS)
def test_expired_token_is_refused(client, db, mocker, token_for, action):
    headers = token_for(PRIMARY)
    mocker.patch.object(family_access, "FAMILY_TOKEN_MAX_AGE", -1)
    res = call(client, action, headers)
    assert res.status_code == 403 and res.json["verification_required"] is True
    assert_untouched(db)


def test_forged_tokens_are_refused(client, app, token_for):
    good = token_for(PRIMARY)["X-Family-Token"]
    wrong_key = URLSafeTimedSerializer("another-key", salt="hms-family-access").dumps({"member": "P123", "family": "P123"})
    for bad in (good[:-2] + "xx", wrong_key, "garbage"):
        assert call(client, "view", {"X-Family-Token": bad}).status_code == 403


def test_login_and_family_tokens_are_not_interchangeable(client, token_for, login_as):
    family = token_for(PRIMARY)["X-Family-Token"]
    assert client.get("/api/patients", headers={"Authorization": f"Bearer {family}"}).status_code in (401, 422)
    jwt = login_as("receptionist")["Authorization"].split()[1]
    assert call(client, "view", {"X-Family-Token": jwt}).status_code == 403


def test_unknown_dependant_is_refused_without_saying_so(client, db, token_for):
    db["psrn"].return_value = None
    res = call(client, "delete", token_for(PRIMARY))
    assert res.status_code == 403 and res.json["verification_required"] is True
    assert_untouched(db)


def test_ids_are_matched_in_any_case(client, db, token_for):
    headers = token_for({"institute_id": "p123", "psrn_id": "p123"})
    assert call(client, "view", headers, psrn="p123").status_code == 200
    assert call(client, "add", headers, psrn="p123").status_code == 201
    saved = db["register"].call_args[0][0]
    assert saved["psrn_id"] == "P123" and saved["institute_id"] == "P123-SON2"


def test_verified_otp_opens_the_family(client, mocker):
    mocker.patch("database.verify_patient_otp", return_value=(True, ""))
    mocker.patch("database.get_patient_by_id", return_value={**PRIMARY, "name": "Prof"})
    res = client.post("/api/public/verify-otp", json={"institute_id": "P123", "otp": "1234"})
    assert res.status_code == 200
    assert call(client, "delete", {"X-Family-Token": res.json["family_token"]}).status_code == 200


def test_wrong_otp_gives_no_token(client, mocker):
    mocker.patch("database.verify_patient_otp", return_value=(False, "Invalid OTP."))
    res = client.post("/api/public/verify-otp", json={"institute_id": "P123", "otp": "0000"})
    assert res.status_code == 400 and "family_token" not in res.json


def test_browser_may_send_the_family_header(client):
    res = client.options("/api/family/P123", headers={
        "Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "X-Family-Token"})
    assert "x-family-token" in res.headers["Access-Control-Allow-Headers"].lower()
