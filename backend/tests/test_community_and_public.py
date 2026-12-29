def test_public_rescue_feed_masks_private_contact_and_supports_filters(client):
    resp = client.get("/api/v1/listings/public?dietary_type=VEG")
    assert resp.status_code == 200
    items = resp.get_json()["listings"]
    assert len(items) >= 2
    for item in items:
        assert item["dietary_type"] == "VEG"
        assert "donor_phone" not in item
        assert "pickup_instructions" not in item


def test_community_partner_volunteer_and_newsletter_endpoints(client):
    partner = client.post(
        "/api/v1/community/partners",
        json={
            "organization_name": "Indus Banquet Hall",
            "partner_type": "EVENT_HALL",
            "frequency": "RECURRING",
            "hyderabad_address": "Thandi Sarak, Hyderabad",
            "contact_name": "Sajid Memon",
            "contact_phone": "+92-300-8899776",
            "avg_surplus_capacity": 60,
        },
    )
    assert partner.status_code == 201

    volunteer = client.post(
        "/api/v1/community/volunteers",
        json={
            "full_name": "Hina Shaikh",
            "phone": "+92-301-9988776",
            "hyderabad_zone": "Qasimabad",
            "vehicle_type": "BIKE",
            "availability": "Weekends",
        },
    )
    assert volunteer.status_code == 201

    sub = client.post(
        "/api/v1/community/newsletter",
        json={"email": "community@mealmitar.org"},
    )
    assert sub.status_code == 201

    # Duplicate subscription handled gracefully
    dup = client.post(
        "/api/v1/community/newsletter",
        json={"email": "community@mealmitar.org"},
    )
    assert dup.status_code == 200


def test_dual_otp_pickup_and_delivery_handshake_and_founding_partner_count(client):
    from tests.conftest import login_and_get_headers

    # Confirm impact summary reports exactly 2 official founding verified partners
    summary = client.get("/api/v1/impact/summary").get_json()
    assert summary["verified_partners"] == 2

    recipient_headers = login_and_get_headers(
        client, "recipient@mealmitar.org", "Recipient@1234"
    )
    discovered = client.get(
        "/api/v1/listings/discover?lat=25.40&lng=68.36&radius_km=15",
        headers=recipient_headers,
    ).get_json()["listings"]
    non_bulk = next(item for item in discovered if not item["is_bulk"])

    claim_resp = client.post(
        "/api/v1/claims",
        headers=recipient_headers,
        json={"listing_id": non_bulk["listing_id"]},
    )
    assert claim_resp.status_code == 201
    claim = claim_resp.get_json()["claim"]
    claim_id = claim["claim_id"]
    pickup_otp = claim["pickup_code"]
    delivery_otp = claim["delivery_otp"]
    assert len(pickup_otp) == 6
    assert len(delivery_otp) == 6

    # Step 1: wrong Pickup OTP fails (400), correct Pickup OTP succeeds (200)
    bad_p = client.post(
        f"/api/v1/claims/{claim_id}/verify-pickup",
        headers=recipient_headers,
        json={"pickup_otp": "000000" if pickup_otp != "000000" else "999999"},
    )
    assert bad_p.status_code == 400

    ok_p = client.post(
        f"/api/v1/claims/{claim_id}/verify-pickup",
        headers=recipient_headers,
        json={"pickup_otp": pickup_otp},
    )
    assert ok_p.status_code == 200
    assert ok_p.get_json()["claim"]["pickup_verified"] is True

    # Step 2: wrong Delivery OTP fails (400), correct Delivery OTP + photo proof completes
    bad_d = client.post(
        f"/api/v1/claims/{claim_id}/complete",
        headers=recipient_headers,
        json={"delivery_otp": "000000" if delivery_otp != "000000" else "999999"},
    )
    assert bad_d.status_code == 400

    ok_d = client.post(
        f"/api/v1/claims/{claim_id}/complete",
        headers=recipient_headers,
        json={
            "delivery_otp": delivery_otp,
            "delivery_photo_url": "/api/v1/claims/proofs/sample_proof.jpg",
        },
    )
    assert ok_d.status_code == 200
    assert ok_d.get_json()["claim"]["delivery_photo_url"] == "/api/v1/claims/proofs/sample_proof.jpg"
    assert client.get("/api/v1/impact/summary").get_json()["total_donations"] == 1
