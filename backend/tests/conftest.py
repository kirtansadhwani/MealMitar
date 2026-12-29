import os
import pytest
from app import create_app
from app.cli import seed_database
from app.config import TestingConfig
from app.extensions import db


@pytest.fixture()
def app(tmp_path):
    default_test_db = f"sqlite:///{(tmp_path / 'mealmitar_test.db').as_posix()}"

    class LocalTestConfig(TestingConfig):
        UPLOAD_FOLDER = str(tmp_path / "ngo_docs")
        SQLALCHEMY_DATABASE_URI = os.getenv("TEST_DATABASE_URL", default_test_db)
        SQLALCHEMY_ENGINE_OPTIONS = (
            {"connect_args": {"timeout": 15, "check_same_thread": False}}
            if not os.getenv("TEST_DATABASE_URL")
            else {"pool_pre_ping": True}
        )

    flask_app = create_app(LocalTestConfig)
    with flask_app.app_context():
        db.create_all()
        seed_database(include_demo=True)
        yield flask_app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def login_and_get_headers(client, email: str, password: str) -> dict:
    resp = client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert resp.status_code == 200, resp.get_json()
    token = resp.get_json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
