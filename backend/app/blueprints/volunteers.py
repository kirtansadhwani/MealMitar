from flask import Blueprint, jsonify, request
from app.middleware.rbac import get_current_user, roles_required
from app.models import Claim, VolunteerTask
from app.services.ttl_service import sync_expired_states
from app.services.volunteer_service import (
    VolunteerError,
    accept_task,
    update_task_status,
)

volunteers_bp = Blueprint("volunteers", __name__, url_prefix="/api/v1/volunteer")


@volunteers_bp.route("/tasks/open", methods=["GET"])
@roles_required("VOLUNTEER", "ADMIN")
def list_open_tasks():
    sync_expired_states()
    tasks = (
        VolunteerTask.query.join(Claim, VolunteerTask.claim_id == Claim.claim_id)
        .filter(VolunteerTask.status == "OPEN", Claim.status == "ACTIVE_HOLD")
        .order_by(VolunteerTask.created_at.asc())
        .all()
    )
    return (
        jsonify(
            {
                "tasks": [t.to_dict(include_private=False) for t in tasks],
                "disclaimer": (
                    "MealMitar coordinates community volunteer handoffs only and does not "
                    "operate a commercial transport fleet or guarantee delivery."
                ),
            }
        ),
        200,
    )


@volunteers_bp.route("/tasks/mine", methods=["GET"])
@roles_required("VOLUNTEER")
def list_my_tasks():
    sync_expired_states()
    user = get_current_user()
    tasks = (
        VolunteerTask.query.filter_by(volunteer_id=user.user_id)
        .order_by(VolunteerTask.updated_at.desc())
        .all()
    )
    return jsonify({"tasks": [t.to_dict(include_private=True) for t in tasks]}), 200


@volunteers_bp.route("/tasks/<int:task_id>/accept", methods=["POST"])
@roles_required("VOLUNTEER")
def accept_task_route(task_id: int):
    user = get_current_user()
    try:
        task = accept_task(volunteer=user, task_id=task_id)
    except VolunteerError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    return (
        jsonify(
            {
                "message": "Volunteer handoff task accepted.",
                "task": task.to_dict(include_private=True),
            }
        ),
        200,
    )


@volunteers_bp.route("/tasks/<int:task_id>/status", methods=["PATCH"])
@roles_required("VOLUNTEER", "ADMIN")
def update_task_status_route(task_id: int):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    new_status = data.get("status")

    try:
        task = update_task_status(
            volunteer=user,
            task_id=task_id,
            new_status=new_status,
            pickup_otp=data.get("pickup_otp"),
            delivery_otp=data.get("delivery_otp"),
            delivery_photo_url=data.get("delivery_photo_url"),
        )
    except VolunteerError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    return (
        jsonify(
            {
                "message": f"Task status updated to {task.status}.",
                "task": task.to_dict(include_private=True),
            }
        ),
        200,
    )
