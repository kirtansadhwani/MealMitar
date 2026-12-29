import os
from flask import Flask, jsonify
from apscheduler.schedulers.background import BackgroundScheduler

from app.config import Config
from app.extensions import bcrypt, cors, db, jwt, migrate
from app.models import JwtBlocklist


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    # Initialize Flask extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    bcrypt.init_app(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", ["*"])}},
        supports_credentials=False,
    )

    # JWT blocklist & clean error responses
    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload):
        jti = jwt_payload.get("jti")
        return JwtBlocklist.query.filter_by(jti=jti).first() is not None

    @jwt.unauthorized_loader
    def missing_token_callback(_reason):
        return jsonify({"error": "Authentication token is required."}), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(_reason):
        return jsonify({"error": "Invalid authentication token."}), 401

    @jwt.expired_token_loader
    def expired_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "Your session has expired. Please sign in again."}), 401

    @jwt.revoked_token_loader
    def revoked_token_callback(_jwt_header, _jwt_payload):
        return jsonify({"error": "This session has been logged out."}), 401

    # Register REST API blueprints
    from app.blueprints.auth import auth_bp
    from app.blueprints.listings import listings_bp
    from app.blueprints.claims import claims_bp
    from app.blueprints.volunteers import volunteers_bp
    from app.blueprints.ngo import ngo_bp
    from app.blueprints.admin import admin_bp
    from app.blueprints.notifications import notifications_bp
    from app.blueprints.impact import impact_bp
    from app.blueprints.community import community_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(listings_bp)
    app.register_blueprint(claims_bp)
    app.register_blueprint(volunteers_bp)
    app.register_blueprint(ngo_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(notifications_bp)
    app.register_blueprint(impact_bp)
    app.register_blueprint(community_bp)

    # Health check endpoint
    @app.route("/api/v1/health", methods=["GET"])
    def health_check():
        return (
            jsonify(
                {
                    "status": "ok",
                    "service": "MealMitar REST API",
                    "pilot_area": "Hyderabad, Sindh, Pakistan",
                }
            ),
            200,
        )

    # Generic JSON error handlers (never expose stack traces per NFR-SEC-009)
    @app.errorhandler(400)
    def handle_400(_err):
        return jsonify({"error": "Bad request."}), 400

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(405)
    def handle_405(_err):
        return jsonify({"error": "Method not allowed."}), 405

    @app.errorhandler(413)
    def handle_413(_err):
        return jsonify({"error": "Uploaded file exceeds the maximum allowed size."}), 413

    @app.errorhandler(500)
    def handle_500(_err):
        db.session.rollback()
        return jsonify({"error": "An unexpected internal error occurred."}), 500

    # Register CLI commands (`flask seed`)
    from app.cli import register_cli

    register_cli(app)

    # Optional 60-second TTL scheduler (runs alongside lazy TTL checks)
    if app.config.get("ENABLE_TTL_SCHEDULER") and not app.config.get("TESTING"):
        _start_ttl_scheduler(app)

    return app


def _start_ttl_scheduler(app: Flask) -> None:
    if getattr(app, "_ttl_scheduler_started", False):
        return
    # Avoid duplicate scheduler when Werkzeug reloader starts a parent + child process
    if os.environ.get("FLASK_ENV") == "development" and os.environ.get("WERKZEUG_RUN_MAIN") != "true":
        return

    from app.services.ttl_service import sync_expired_states

    scheduler = BackgroundScheduler(daemon=True)

    def _job():
        with app.app_context():
            try:
                sync_expired_states()
            except Exception:
                db.session.rollback()

    scheduler.add_job(_job, "interval", seconds=60, id="mealmitar_ttl_sync", replace_existing=True)
    scheduler.start()
    app._ttl_scheduler_started = True
    app._ttl_scheduler = scheduler
