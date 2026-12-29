from datetime import timedelta
from app.extensions import db
from app.models import Claim, FoodListing
from app.services.ttl_service import sync_expired_states
from app.utils.time_utils import isoformat_utc, utc_now
from tests.conftest import login_and_get_headers


def test_donor_listing_lifecycle_and_privacy_masking(client):
    donor_headers = login_and_get_headers(client, "donor@mealmitar.org", "Donor@1234")
    recipient_headers = login_and_get_headers(
        client, "recipient@mealmitar.org", "Recipient@1234"
    )

    cats = client.get("/api/v1/categories").get_json()["categories"]
    deadline = isoformat_utc(utc_now() + timedelta(hours=2))

    created = client.post(
        "/api/v1/listings",
        headers=donor_headers,
        json={
            "title": "Evening Daal Chawal Boxes",
            "category_id": cats[0]["category_id"],
            "quantity_value": 10,
            "quantity_unit": "PACKS",
            "food_condition": "FRESHLY_COOKED",
            "pickup_address": "Latifabad Unit 8, Hyderabad",
            "pickup_lat": 25.3740,
            "pickup_lng": 68.3520,
            "pickup_instructions": "Ring rear kitchen bell",
            "collection_deadline": deadline,
            "safety_declaration_accepted": True,
        },
    )
    assert created.status_code == 201
    listing_id = created.get_json()["listing"]["listing_id"]

    # Non-claimant recipient should not see private pickup_instructions / donor_phone
    detail = client.get(
        f"/api/v1/listings/{listing_id}", headers=recipient_headers
    ).get_json()["listing"]
    assert "pickup_instructions" not in detail
    assert "donor_phone" not in detail

    # Donor can edit before it is claimed
    upd = client.patch(
        f"/api/v1/listings/{listing_id}",
        headers=donor_headers,
        json={"title": "Updated Evening Daal Chawal Boxes"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["listing"]["title"] == "Updated Evening Daal Chawal Boxes"

    # Donor can soft-remove an available listing
    removed = client.delete(f"/api/v1/listings/{listing_id}", headers=donor_headers)
    assert removed.status_code == 200


def test_ttl_expiration_and_hold_release_policy(client, app):
    recipient_headers = login_and_get_headers(
        client, "recipient@mealmitar.org", "Recipient@1234"
    )
    discovered = client.get(
        "/api/v1/listings/discover?lat=25.38&lng=68.35&radius_km=15",
        headers=recipient_headers,
    ).get_json()["listings"]
    non_bulk = next(item for item in discovered if not item["is_bulk"])

    claim_resp = client.post(
        "/api/v1/claims",
        headers=recipient_headers,
        json={"listing_id": non_bulk["listing_id"]},
    )
    assert claim_resp.status_code == 201
    claim_id = claim_resp.get_json()["claim"]["claim_id"]

    # Force the reservation hold to expire while collection_deadline is still in the future
    with app.app_context():
        claim = db.session.get(Claim, claim_id)
        claim.hold_expires_at = utc_now() - timedelta(minutes=2)
        db.session.commit()
        result = sync_expired_states()
        assert result["released_claims"] == 1
        listing = db.session.get(FoodListing, non_bulk["listing_id"])
        assert listing.status == "AVAILABLE"
        assert db.session.get(Claim, claim_id).status == "EXPIRED"
