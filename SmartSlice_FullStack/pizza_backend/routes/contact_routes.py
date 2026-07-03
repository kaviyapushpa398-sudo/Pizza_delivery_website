"""
routes/contact_routes.py
POST /api/contact -> save a contact message (optional feature)
"""

from flask import Blueprint, request, jsonify

from extensions import db
from models.contact_message import ContactMessage
from utils.validators import is_valid_email, require_fields

contact_bp = Blueprint("contact", __name__, url_prefix="/api/contact")


@contact_bp.route("", methods=["POST"])
def submit_contact():
    data = request.get_json(silent=True) or {}
    missing = require_fields(data, ["name", "email", "message"])
    if missing:
        return jsonify({"success": False, "message": f"Missing required field(s): {', '.join(missing)}"}), 400

    if not is_valid_email(data["email"]):
        return jsonify({"success": False, "message": "Please enter a valid email address"}), 400

    msg = ContactMessage(
        name=data["name"].strip(),
        email=data["email"].strip().lower(),
        subject=(data.get("subject") or "").strip() or None,
        message=data["message"].strip(),
    )
    db.session.add(msg)
    db.session.commit()

    return jsonify({"success": True, "message": "Thanks! We'll get back to you soon."}), 201
