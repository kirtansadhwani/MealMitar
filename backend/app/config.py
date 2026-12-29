import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-secret-key")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-only-change-jwt-secret")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        minutes=int(os.getenv("JWT_ACCESS_TOKEN_MINUTES", "60"))
    )
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        days=int(os.getenv("JWT_REFRESH_TOKEN_DAYS", "7"))
    )
    JWT_TOKEN_LOCATION = ["headers"]

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL",
        "mysql+pymysql://root:@127.0.0.1:3306/mealmitar_db?charset=utf8mb4",
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = (
        {"connect_args": {"timeout": 15, "check_same_thread": False}}
        if SQLALCHEMY_DATABASE_URI.startswith("sqlite")
        else {"pool_pre_ping": True, "pool_recycle": 280}
    )

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    # Business rules & pilot defaults (Hyderabad, Sindh)
    DEFAULT_CITY_LAT = 25.3960
    DEFAULT_CITY_LNG = 68.3578
    RESERVATION_HOLD_MINUTES = int(os.getenv("RESERVATION_HOLD_MINUTES", "30"))
    BULK_SERVINGS_THRESHOLD = int(os.getenv("BULK_SERVINGS_THRESHOLD", "20"))
    INDIVIDUAL_MAX_ACTIVE_CLAIMS = int(os.getenv("INDIVIDUAL_MAX_ACTIVE_CLAIMS", "2"))
    DEFAULT_SEARCH_RADIUS_KM = float(os.getenv("DEFAULT_SEARCH_RADIUS_KM", "5.0"))
    MAX_SEARCH_RADIUS_KM = float(os.getenv("MAX_SEARCH_RADIUS_KM", "25.0"))
    NEARBY_ALERT_RADIUS_KM = float(os.getenv("NEARBY_ALERT_RADIUS_KM", "5.0"))
    KG_PER_SERVING = float(os.getenv("KG_PER_SERVING", "0.4"))
    CONVERSION_RULE_VERSION = os.getenv("CONVERSION_RULE_VERSION", "v1.0-0.4kg")
    ENABLE_TTL_SCHEDULER = os.getenv("ENABLE_TTL_SCHEDULER", "true").lower() == "true"

    # Private NGO document storage
    UPLOAD_FOLDER = str(
        (BASE_DIR / os.getenv("UPLOAD_FOLDER", "uploads/ngo_docs")).resolve()
    )
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH_MB", "5")) * 1024 * 1024
    ALLOWED_DOC_EXTENSIONS = {"pdf", "png", "jpg", "jpeg"}


class TestingConfig(Config):
    TESTING = True
    ENABLE_TTL_SCHEDULER = False
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "TEST_DATABASE_URL", "sqlite:///:memory:"
    )
    SQLALCHEMY_ENGINE_OPTIONS = {}
