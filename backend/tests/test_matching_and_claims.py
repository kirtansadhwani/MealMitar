from concurrent.futures import ThreadPoolExecutor
from app.services.matching_service import haversine_km
from tests.conftest import login_and_get_headers


def test_haversine_distance_accuracy():
    # Latifabad Unit 7 to Saddar Hyderabad (~2.9 - 3.5 km)
    dist = haversine_km(25.3712, 68.3536, 25.3960, 68.3680)
    assert 2.5 < dist < 4.0


def test_unverified_ngo_blocked_from_bulk_claim_and_verified_ngo_allowed(client):
    # Register a new unverified NGO
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Pending NGO Rep",
            "email": "pendingngo@example.com",
            "password": "Password123!",
            "phone": "+92-300-7788990",
            "role": "NGO",
            "organization_name": "Sindh Care Trust",
            "registration_number": "REG-991",
            "intake_capacity": 60,
        },
    )
    assert reg.status_code == 201
    pending_headers = {"Authorization": f"Bearer {reg.get_json()['access_token']}"}
    verified_headers = login_and_get_headers(client, "ngo@mealmitar.org", "Ngo@1234")

    discovered = client.get(
        "/api/v1/listings/discover?lat=25.39&lng=68.36&radius_km=15",
        headers=verified_headers,
    ).get_json()["listings"]
    bulk_listing = next(item for item in discovered if item["is_bulk"])

    # Unverified NGO must be rejected (FR-CLM-010, BR-008)
    denied = client.post(
        "/api/v1/claims",
        headers=pending_headers,
        json={"listing_id": bulk_listing["listing_id"]},
    )
    assert denied.status_code == 403

    # Verified NGO succeeds
    ok = client.post(
        "/api/v1/claims",
        headers=verified_headers,
        json={"listing_id": bulk_listing["listing_id"]},
    )
    assert ok.status_code == 201

    # Second attempt on the same listing must return 409 Conflict (FR-CLM-004/005)
    dup = client.post(
        "/api/v1/claims",
        headers=verified_headers,
        json={"listing_id": bulk_listing["listing_id"]},
    )
    assert dup.status_code == 409


def test_concurrent_claim_requests_allow_exactly_one_winner(app, client):
    """Verify single-active-claim guarantee under concurrent requests (NFR-PERF-002)."""
    verified_headers = login_and_get_headers(client, "ngo@mealmitar.org", "Ngo@1234")
    discovered = client.get(
        "/api/v1/listings/discover?lat=25.39&lng=68.36&radius_km=15",
        headers=verified_headers,
    ).get_json()["listings"]
    target_id = next(item["listing_id"] for item in discovered if not item["is_bulk"])

    # Create 5 distinct recipients to race on the same listing
    tokens = []
    for idx in range(5):
        resp = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"Racer {idx}",
                "email": f"racer{idx}@example.com",
                "password": "Password123!",
                "phone": f"+92-300-990000{idx}",
                "role": "RECIPIENT",
            },
        )
        assert resp.status_code == 201
        tokens.append(resp.get_json()["access_token"])

    def attempt(token: str) -> int:
        c = app.test_client()
        r = c.post(
            "/api/v1/claims",
            headers={"Authorization": f"Bearer {token}"},
            json={"listing_id": target_id},
        )
        return r.status_code

    with ThreadPoolExecutor(max_workers=5) as pool:
        statuses = list(pool.map(attempt, tokens))

    assert statuses.count(201) == 1
    assert all(code in (201, 409) for code in statuses)
