"""
routes/pizza_routes.py
GET  /api/pizzas                 -> list (optional ?category=veg)
GET  /api/pizzas/search?q=...    -> search by name/description/tag
GET  /api/pizzas/<id>            -> single pizza
GET  /api/categories             -> list categories

Admin CRUD (JWT + admin role required):
POST   /api/admin/pizzas
PUT    /api/admin/pizzas/<id>
DELETE /api/admin/pizzas/<id>
"""

from flask import Blueprint, request, jsonify

from extensions import db
from models.pizza import Pizza
from models.category import Category
from utils.decorators import admin_required
from utils.validators import require_fields

pizza_bp = Blueprint("pizzas", __name__, url_prefix="/api")


@pizza_bp.route("/categories", methods=["GET"])
def list_categories():
    categories = Category.query.all()
    return jsonify({"success": True, "categories": [c.to_dict() for c in categories]}), 200


@pizza_bp.route("/pizzas", methods=["GET"])
def list_pizzas():
    category = request.args.get("category")
    query = Pizza.query
    if category and category != "all":
        query = query.join(Category).filter(Category.category_name == category)
    pizzas = query.order_by(Pizza.pizza_id).all()
    return jsonify({"success": True, "pizzas": [p.to_dict() for p in pizzas]}), 200


@pizza_bp.route("/pizzas/search", methods=["GET"])
def search_pizzas():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify({"success": True, "pizzas": []}), 200

    like = f"%{q}%"
    pizzas = Pizza.query.filter(
        db.or_(Pizza.pizza_name.ilike(like), Pizza.description.ilike(like))
    ).all()
    return jsonify({"success": True, "pizzas": [p.to_dict() for p in pizzas]}), 200


@pizza_bp.route("/pizzas/<int:pizza_id>", methods=["GET"])
def get_pizza(pizza_id):
    pizza = Pizza.query.get(pizza_id)
    if not pizza:
        return jsonify({"success": False, "message": "Pizza not found"}), 404
    return jsonify({"success": True, "pizza": pizza.to_dict()}), 200


# ================================================================
# ADMIN CRUD
# ================================================================

@pizza_bp.route("/admin/pizzas", methods=["POST"])
@admin_required
def create_pizza():
    data = request.get_json(silent=True) or {}
    missing = require_fields(data, ["pizza_name", "price", "category_name"])
    if missing:
        return jsonify({"success": False, "message": f"Missing required field(s): {', '.join(missing)}"}), 400

    try:
        price = float(data["price"])
        if price <= 0:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "Price must be a positive number"}), 400

    category = Category.query.filter_by(category_name=data["category_name"].strip()).first()
    if not category:
        category = Category(category_name=data["category_name"].strip())
        db.session.add(category)
        db.session.flush()

    pizza = Pizza(
        category_id=category.category_id,
        pizza_name=data["pizza_name"].strip(),
        description=(data.get("description") or "").strip() or None,
        image=(data.get("image") or "🍕").strip(),
        price=price,
        size=data.get("size", "Small"),
        availability=bool(data.get("availability", True)),
        badge=(data.get("badge") or "").strip() or None,
    )
    db.session.add(pizza)
    db.session.commit()

    return jsonify({"success": True, "message": "Pizza added", "pizza": pizza.to_dict()}), 201


@pizza_bp.route("/admin/pizzas/<int:pizza_id>", methods=["PUT"])
@admin_required
def update_pizza(pizza_id):
    pizza = Pizza.query.get(pizza_id)
    if not pizza:
        return jsonify({"success": False, "message": "Pizza not found"}), 404

    data = request.get_json(silent=True) or {}

    if "pizza_name" in data and data["pizza_name"].strip():
        pizza.pizza_name = data["pizza_name"].strip()
    if "description" in data:
        pizza.description = (data.get("description") or "").strip() or None
    if "image" in data and data["image"]:
        pizza.image = data["image"].strip()
    if "price" in data:
        try:
            price = float(data["price"])
            if price <= 0:
                raise ValueError()
            pizza.price = price
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "Price must be a positive number"}), 400
    if "size" in data and data["size"]:
        pizza.size = data["size"]
    if "availability" in data:
        pizza.availability = bool(data["availability"])
    if "badge" in data:
        pizza.badge = (data.get("badge") or "").strip() or None
    if "category_name" in data and data["category_name"].strip():
        category = Category.query.filter_by(category_name=data["category_name"].strip()).first()
        if not category:
            category = Category(category_name=data["category_name"].strip())
            db.session.add(category)
            db.session.flush()
        pizza.category_id = category.category_id

    db.session.commit()
    return jsonify({"success": True, "message": "Pizza updated", "pizza": pizza.to_dict()}), 200


@pizza_bp.route("/admin/pizzas/<int:pizza_id>", methods=["DELETE"])
@admin_required
def delete_pizza(pizza_id):
    pizza = Pizza.query.get(pizza_id)
    if not pizza:
        return jsonify({"success": False, "message": "Pizza not found"}), 404

    db.session.delete(pizza)
    db.session.commit()
    return jsonify({"success": True, "message": "Pizza deleted"}), 200
