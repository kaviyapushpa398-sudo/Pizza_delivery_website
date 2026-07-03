"""
routes/order_routes.py
POST /api/orders        -> place an order from the current cart
GET  /api/orders         -> order history for the logged-in user
GET  /api/orders/<id>    -> single order detail (owner or admin)
"""

import json
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db
from models.cart import Cart
from models.order import Order
from models.order_item import OrderItem
from models.payment import Payment
from utils.validators import require_fields

order_bp = Blueprint("orders", __name__, url_prefix="/api/orders")


@order_bp.route("", methods=["POST"])
@jwt_required()
def place_order():
    user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}

    missing = require_fields(data, ["delivery_name", "delivery_phone", "delivery_address", "payment_method"])
    if missing:
        return jsonify({"success": False, "message": f"Missing required field(s): {', '.join(missing)}"}), 400

    if data["payment_method"] not in ("card", "upi", "cod"):
        return jsonify({"success": False, "message": "Invalid payment method"}), 400

    cart_items = Cart.query.filter_by(user_id=user_id).all()
    if not cart_items:
        return jsonify({"success": False, "message": "Your cart is empty"}), 400

    subtotal = sum(float(i.subtotal) for i in cart_items)
    delivery_fee = 40 if subtotal > 0 else 0
    tax = round(subtotal * 0.05, 2)
    discount = float(data.get("discount", 0) or 0)
    total = round(subtotal + delivery_fee + tax - discount, 2)

    order = Order(
        user_id=user_id,
        total_amount=total,
        order_status="pending",
        payment_method=data["payment_method"],
        delivery_address=data["delivery_address"].strip(),
        delivery_name=data["delivery_name"].strip(),
        delivery_phone=data["delivery_phone"].strip(),
    )
    db.session.add(order)
    db.session.flush()  # get order.order_id before commit

    for item in cart_items:
        custom = json.loads(item.customization) if item.customization else {}
        unit_price = custom.get("unit_price", float(item.pizza.price))
        db.session.add(OrderItem(
            order_id=order.order_id,
            pizza_id=item.pizza_id,
            quantity=item.quantity,
            price=unit_price,
            customization=item.customization,
        ))

    # Simulated payment: card/upi succeed immediately, COD stays pending until delivery
    payment_status = "pending" if data["payment_method"] == "cod" else "success"
    payment = Payment(
        order_id=order.order_id,
        payment_status=payment_status,
        transaction_id=Payment.generate_transaction_id(),
        amount=total,
    )
    db.session.add(payment)

    # Clear the cart now that the order has been created
    Cart.query.filter_by(user_id=user_id).delete()

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Order placed successfully",
        "order": order.to_dict(),
        "payment": payment.to_dict(),
    }), 201


@order_bp.route("", methods=["GET"])
@jwt_required()
def order_history():
    user_id = get_jwt_identity()
    orders = Order.query.filter_by(user_id=user_id).order_by(Order.order_date.desc()).all()
    return jsonify({"success": True, "orders": [o.to_dict() for o in orders]}), 200


@order_bp.route("/<int:order_id>", methods=["GET"])
@jwt_required()
def get_order(order_id):
    user_id = get_jwt_identity()
    claims = get_jwt()

    order = Order.query.get(order_id)
    if not order:
        return jsonify({"success": False, "message": "Order not found"}), 404

    if str(order.user_id) != str(user_id) and claims.get("role") != "admin":
        return jsonify({"success": False, "message": "Not authorized to view this order"}), 403

    return jsonify({"success": True, "order": order.to_dict()}), 200
