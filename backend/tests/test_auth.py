from app.models import User
from tests.conftest import login_and_get_headers


def test_registration_hashes_password_and_blocks_admin_self_signup(client, app):
    # Admin self-registration must be rejected
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Fake Admin",
            "email": "fakeadmin@example.com",
            "password": "Password123!",
            "phone": "+92-300-1111111",
            "role": "ADMIN",
        },
    )
    assert resp.status_code == 422

    # Valid donor registration
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Zainab Ali",
            "email": "zainab@example.com",
            "password": "Password123!",
            "phone": "+92-300-1234567",
            "role": "DONOR",
            "donor_type": "INDIVIDUAL",
        },
    )
    assert resp.status_code == 201
    with app.app_context():
        user = User.query.filter_by(email="zainab@example.com").first()
        assert user is not None
        assert user.password_hash != "Password123!"
        assert user.password_hash.startswith("$2")


def test_login_generic_error_and_logout_revokes_token(client):
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "donor@mealmitar.org", "password": "wrongpassword"},
    )
    assert bad.status_code == 401
    assert "Invalid email or password" in bad.get_json()["error"]

    headers = login_and_get_headers(client, "donor@mealmitar.org", "Donor@1234")
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200

    out = client.post("/api/v1/auth/logout", headers=headers)
    assert out.status_code == 200

    revoked = client.get("/api/v1/auth/me", headers=headers)
    assert revoked.status_code == 401


def test_rbac_blocks_cross_role_access(client):
    recipient_headers = login_and_get_headers(
        client, "recipient@mealmitar.org", "Recipient@1234"
    )
    assert (
        client.get("/api/v1/admin/ngos", headers=recipient_headers).status_code == 403
    )
    assert (
        client.get("/api/v1/listings/mine", headers=recipient_headers).status_code
        == 403
    )
