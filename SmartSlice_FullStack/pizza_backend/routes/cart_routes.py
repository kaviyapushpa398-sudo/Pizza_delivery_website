"""
routes/cart_routes.py
GET    /api/cart          -> current user's cart
POST   /api/cart          -> add item to cart
PUT    /api/cart/<id>     -> update quantity
DELETE /api/cart/<id>     -> remove item
DELETE /api/cart          -> clear entire cart
"""

import json
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from extensions import db
from models.cart import Cart
from models.pizza import Pizza

cart_bp = Blueprint("cart", __name__, url_prefix="/api/cart")


def _compute_unit_price(pizza, customization):
    """Recompute price server-side so the client can't tamper with totals."""
    size_extra = {"Small": 0, "Medium": 80, "Large": 160}.get(customization.get("size", "Small"), 0)
    cheese_extra = 40 if customization.get("cheese") == "Double Mozzarella" else 0
    toppings = customization.get("toppings") or []
    topping_extra = len(toppings) * 30
    return float(pizza.price) + size_extra + cheese_extra + topping_extra


@cart_bp.route("", methods=["GET"])
@jwt_required()
def view_cart():
    user_id = get_jwt_identity()
    items = Cart.query.filter_by(user_id=user_id).order_by(Cart.cart_id).all()
    cart_data = [i.to_dict() for i in items]
    subtotal = sum(i["subtotal"] for i in cart_data)
    return jsonify({"success": True, "cart": cart_data, "subtotal": subtotal}), 200


@cart_bp.route("", methods=["POST"])
@jwt_required()
def add_to_cart():
    user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}

    pizza_id = data.get("pizza_id")
    quantity = data.get("quantity", 1)

    if not pizza_id:
        return jsonify({"success": False, "message": "pizza_id is required"}), 400
    try:
        quantity = int(quantity)
        if quantity < 1:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "quantity must be a positive integer"}), 400

    pizza = Pizza.query.get(pizza_id)
    if not pizza or not pizza.availability:
        return jsonify({"success": False, "message": "Pizza not available"}), 404

    customization = {
        "size": data.get("size", "Small"),
        "sauce": data.get("sauce", "Classic Tomato"),
        "cheese": data.get("cheese", "Mozzarella"),
        "toppings": data.get("toppings", []),
    }
    unit_price = _compute_unit_price(pizza, customization)
    customization["unit_price"] = unit_price

    cart_item = Cart(
        user_id=user_id,
        pizza_id=pizza_id,
        quantity=quantity,
        subtotal=unit_price * quantity,
        customization=json.dumps(customization),
    )
    db.session.add(cart_item)
    db.session.commit()

    return jsonify({"success": True, "message": "Added to cart", "item": cart_item.to_dict()}), 201


@cart_bp.route("/<int:cart_id>", methods=["PUT"])
@jwt_required()
def update_cart_item(cart_id):
    user_id = get_jwt_identity()
    item = Cart.query.filter_by(cart_id=cart_id, user_id=user_id).first()
    if not item:
        return jsonify({"success": False, "message": "Cart item not found"}), 404

    data = request.get_json(silent=True) or {}
    quantity = data.get("quantity")
    try:
        quantity = int(quantity)
        if quantity < 1:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "quantity must be a positive integer"}), 400

    custom = json.loads(item.customization) if item.customization else {}
    unit_price = custom.get("unit_price", float(item.pizza.price))

    item.quantity = quantity
    item.subtotal = unit_price * quantity
    db.session.commit()

    return jsonify({"success": True, "message": "Cart updated", "item": item.to_dict()}), 200


@cart_bp.route("/<int:cart_id>", methods=["DELETE"])
@jwt_required()
def remove_cart_item(cart_id):
    user_id = get_jwt_identity()
    item = Cart.query.filter_by(cart_id=cart_id, user_id=user_id).first()
    if not item:
        return jsonify({"success": False, "message": "Cart item not found"}), 404

    db.session.delete(item)
    db.session.commit()
    return jsonify({"success": True, "message": "Item removed from cart"}), 200


@cart_bp.route("", methods=["DELETE"])
@jwt_required()
def clear_cart():
    user_id = get_jwt_identity()
    Cart.query.filter_by(user_id=user_id).delete()
    db.session.commit()
    return jsonify({"success": True, "message": "Cart cleared"}), 200
