import io
from tests.conftest import login_and_get_headers


def test_end_to_end_volunteer_handoff_and_impact_recording(client):
    recipient_headers = login_and_get_headers(
        client, "recipient@mealmitar.org", "Recipient@1234"
    )
    volunteer_headers = login_and_get_headers(
        client, "volunteer@mealmitar.org", "Volunteer@1234"
    )

    discovered = client.get(
        "/api/v1/listings/discover?lat=25.39&lng=68.35&radius_km=15",
        headers=recipient_headers,
    ).get_json()["listings"]
    non_bulk = next(item for item in discovered if not item["is_bulk"])

    # Recipient claims with volunteer handoff requested
    claim_resp = client.post(
        "/api/v1/claims",
        headers=recipient_headers,
        json={
            "listing_id": non_bulk["listing_id"],
            "needs_volunteer": True,
            "dropoff_address": "Qasimabad Phase 1, Hyderabad",
            "dropoff_lat": 25.3990,
            "dropoff_lng": 68.3360,
        },
    )
    assert claim_resp.status_code == 201

    # Volunteer sees task in open queue and accepts it
    open_tasks = client.get(
        "/api/v1/volunteer/tasks/open", headers=volunteer_headers
    ).get_json()["tasks"]
    assert len(open_tasks) == 1
    task_id = open_tasks[0]["task_id"]

    acc = client.post(
        f"/api/v1/volunteer/tasks/{task_id}/accept", headers=volunteer_headers
    )
    assert acc.status_code == 200
    assert acc.get_json()["task"]["status"] == "ASSIGNED"

    # Volunteer marks picked up -> delivered (auto-completes claim & creates donation record)
    pu = client.patch(
        f"/api/v1/volunteer/tasks/{task_id}/status",
        headers=volunteer_headers,
        json={"status": "PICKED_UP"},
    )
    assert pu.status_code == 200

    dlv = client.patch(
        f"/api/v1/volunteer/tasks/{task_id}/status",
        headers=volunteer_headers,
        json={"status": "DELIVERED"},
    )
    assert dlv.status_code == 200

    # Impact summary now reflects completed donation with transparent conversion rule
    summary = client.get("/api/v1/impact/summary").get_json()
    assert summary["total_donations"] == 1
    assert summary["total_meals_rescued"] == non_bulk["estimated_servings"]
    assert summary["methodology"]["conversion_rule_version"] == "v1.0-0.4kg"


def test_ngo_document_upload_and_admin_verification_flow(client):
    admin_headers = login_and_get_headers(client, "admin@mealmitar.org", "Admin@1234")
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Shelter Coordinator",
            "email": "newngo@example.com",
            "password": "Password123!",
            "phone": "+92-300-4455000",
            "role": "NGO",
            "organization_name": "Indus Charity Kitchen",
            "registration_number": "SINDH-2026-42",
        },
    )
    assert reg.status_code == 201
    ngo_headers = {"Authorization": f"Bearer {reg.get_json()['access_token']}"}
    org_id = reg.get_json()["user"]["ngo_organization"]["org_id"]

    # Upload credential document
    upload = client.post(
        "/api/v1/ngo/documents",
        headers=ngo_headers,
        data={
            "document_type": "SWD Registration Certificate",
            "file": (io.BytesIO(b"%PDF-1.4 mock credential"), "certificate.pdf"),
        },
        content_type="multipart/form-data",
    )
    assert upload.status_code == 201
    doc_id = upload.get_json()["document"]["doc_id"]

    # Another non-admin user cannot download private NGO credential doc (NFR-SEC-006)
    recipient_headers = login_and_get_headers(
        client, "recipient@mealmitar.org", "Recipient@1234"
    )
    assert (
        client.get(f"/api/v1/ngo/documents/{doc_id}", headers=recipient_headers).status_code
        == 403
    )

    # Admin can download and approve NGO
    assert (
        client.get(f"/api/v1/ngo/documents/{doc_id}", headers=admin_headers).status_code
        == 200
    )
    approved = client.patch(
        f"/api/v1/admin/ngos/{org_id}/verify",
        headers=admin_headers,
        json={"decision": "APPROVED"},
    )
    assert approved.status_code == 200
    assert approved.get_json()["organization"]["verification_status"] == "APPROVED"
