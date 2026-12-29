from flask import Blueprint, jsonify
from app.extensions import db
from app.middleware.rbac import get_current_user, roles_required
from app.models import Notification

notifications_bp = Blueprint(
    "notifications", __name__, url_prefix="/api/v1/notifications"
)


@notifications_bp.route("", methods=["GET"])
@roles_required()
def list_notifications():
    user = get_current_user()
    items = (
        Notification.query.filter_by(user_id=user.user_id)
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )
    unread_count = Notification.query.filter_by(
        user_id=user.user_id, is_read=False
    ).count()
    return (
        jsonify(
            {
                "notifications": [n.to_dict() for n in items],
                "unread_count": unread_count,
                "delivery_channel": "IN_APP_ONLY",
            }
        ),
        200,
    )


@notifications_bp.route("/<int:notification_id>/read", methods=["PATCH"])
@roles_required()
def mark_read(notification_id: int):
    user = get_current_user()
    notif = db.session.get(Notification, notification_id)
    if notif is None or notif.user_id != user.user_id:
        return jsonify({"error": "Notification not found."}), 404
    notif.is_read = True
    db.session.commit()
    return jsonify({"notification": notif.to_dict()}), 200


@notifications_bp.route("/read-all", methods=["PATCH"])
@roles_required()
def mark_all_read():
    user = get_current_user()
    Notification.query.filter_by(user_id=user.user_id, is_read=False).update(
        {"is_read": True}
    )
    db.session.commit()
    return jsonify({"message": "All notifications marked as read."}), 200
