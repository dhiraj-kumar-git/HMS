import logging
import os
from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
import database  # Import database functions

load_dotenv()
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY")
if len(app.config["JWT_SECRET_KEY"] or "") < 32:
    logger.warning("JWT_SECRET_KEY is missing or shorter than 32 bytes; use a long random secret in production.")
jwt = JWTManager(app)

@jwt.token_in_blocklist_loader
def check_if_token_is_revoked(jwt_header, jwt_payload):
    jti = jwt_payload["jti"]
    if database.redis_client and not getattr(database, "is_redis_backoff_active", lambda: False)():
        try:
            token_in_redis = database.redis_client.get(f"blocklist_{jti}")
            if token_in_redis is not None:
                return True
        except Exception as exc:
            if hasattr(database, "mark_redis_down"):
                database.mark_redis_down()
            logger.warning("Redis blocklist lookup failed; falling back to DB sessions: %s", exc)
    session_id = jwt_payload.get("session_id")
    if session_id:
        try:
            session = database.sessions.find_one({"session_id": session_id}, {"_id": 0, "active": 1})
            if isinstance(session, dict) and session.get("active") is False:
                return True
        except Exception as exc:
            logger.warning("Session revocation fallback check failed: %s", exc)
    return False
cors_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if origin.strip()]
CORS(app, supports_credentials=True, resources={r"/*": {"origins": cors_origins}})

from app.routes.auth_routes import auth_bp
app.register_blueprint(auth_bp)
from app.routes.staff_routes import staff_bp
app.register_blueprint(staff_bp)
from app.routes.inventory_routes import inventory_bp
app.register_blueprint(inventory_bp)
from app.routes.lab_routes import lab_bp
app.register_blueprint(lab_bp)
from app.routes.public_routes import public_bp
app.register_blueprint(public_bp)
from app.routes.patient_routes import patient_bp
app.register_blueprint(patient_bp)
from app.routes.admin_appointment_routes import admin_appointments_bp
app.register_blueprint(admin_appointments_bp)
from app.routes.admin_lab_report_routes import admin_lab_reports_bp
app.register_blueprint(admin_lab_reports_bp)
from app.routes.admin_billing_routes import admin_billing_bp
app.register_blueprint(admin_billing_bp)
from app.routes.admin_dashboard_routes import admin_dashboard_bp
app.register_blueprint(admin_dashboard_bp)
from app.routes.leaves_routes import leaves_bp
app.register_blueprint(leaves_bp)
from app.routes.swagger_routes import swagger_bp, swaggerui_blueprint
app.register_blueprint(swagger_bp)
app.register_blueprint(swaggerui_blueprint)


@app.route('/health', methods=['GET'])
@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({"status": "ok", "message": "Backend is up and running"}), 200

if __name__ == '__main__':
    debug_enabled = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host='0.0.0.0', port=5000, debug=debug_enabled)
