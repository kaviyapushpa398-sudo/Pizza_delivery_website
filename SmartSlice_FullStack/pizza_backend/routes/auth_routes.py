"""
routes/auth_routes.py
POST /api/auth/register
POST /api/auth/login
"""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token

from extensions import db
from models.user import User
from utils.validators import is_valid_email, is_valid_password, is_valid_phone, require_fields

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    missing = require_fields(data, ["full_name", "email", "password"])
    if missing:
        return jsonify({"success": False, "message": f"Missing required field(s): {', '.join(missing)}"}), 400

    full_name = data["full_name"].strip()
    email = data["email"].strip().lower()
    password = data["password"]
    phone = (data.get("phone") or "").strip() or None
    address = (data.get("address") or "").strip() or None

    if not is_valid_email(email):
        return jsonify({"success": False, "message": "Please enter a valid email address"}), 400
    if not is_valid_password(password):
        return jsonify({"success": False, "message": "Password must be at least 6 characters"}), 400
    if not is_valid_phone(phone):
        return jsonify({"success": False, "message": "Please enter a valid phone number"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"success": False, "message": "Email already registered"}), 409

    user = User(full_name=full_name, email=email, phone=phone, address=address, role="customer")
    user.set_password(password)

    db.session.add(user)
    db.session.commit()

    return jsonify({"success": True, "message": "Account created successfully", "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    missing = require_fields(data, ["email", "password"])
    if missing:
        return jsonify({"success": False, "message": "Please enter email and password"}), 400

    email = data["email"].strip().lower()
    password = data["password"]

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"success": False, "message": "Invalid email or password"}), 401

    token = create_access_token(
        identity=str(user.user_id),
        additional_claims={"role": user.role, "email": user.email, "full_name": user.full_name},
    )

    return jsonify({
        "success": True,
        "message": f"Welcome back, {user.full_name}!",
        "token": token,
        "user": user.to_dict(),
    }), 200
