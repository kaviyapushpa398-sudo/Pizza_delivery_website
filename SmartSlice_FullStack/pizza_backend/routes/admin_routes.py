"""
routes/admin_routes.py
GET /api/admin/orders            -> all orders (any customer)
PUT /api/admin/orders/<id>/status -> update order status
GET /api/admin/stats             -> dashboard summary numbers

(Admin CRUD for pizzas lives in pizza_routes.py alongside the public pizza endpoints.)
"""

from flask import Blueprint, request, jsonify

from extensions import db
from models.order import Order
from utils.decorators import admin_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

VALID_STATUSES = {"pending", "preparing", "baking", "out-for-delivery", "delivered", "cancelled"}


@admin_bp.route("/orders", methods=["GET"])
@admin_required
def all_orders():
    orders = Order.query.order_by(Order.order_date.desc()).all()
    return jsonify({"success": True, "orders": [o.to_dict() for o in orders]}), 200


@admin_bp.route("/orders/<int:order_id>/status", methods=["PUT"])
@admin_required
def update_order_status(order_id):
    order = Order.query.get(order_id)
    if not order:
        return jsonify({"success": False, "message": "Order not found"}), 404

    data = request.get_json(silent=True) or {}
    new_status = data.get("order_status")
    if new_status not in VALID_STATUSES:
        return jsonify({"success": False, "message": f"Invalid status. Must be one of {sorted(VALID_STATUSES)}"}), 400

    order.order_status = new_status
    db.session.commit()

    return jsonify({"success": True, "message": "Order status updated", "order": order.to_dict()}), 200


@admin_bp.route("/stats", methods=["GET"])
@admin_required
def dashboard_stats():
    orders = Order.query.all()
    total = len(orders)
    delivered = sum(1 for o in orders if o.order_status == "delivered")
    pending = sum(1 for o in orders if o.order_status in ("pending", "preparing", "baking"))
    revenue = sum(float(o.total_amount) for o in orders)

    return jsonify({
        "success": True,
        "stats": {
            "total_orders": total,
            "delivered": delivered,
            "pending": pending,
            "revenue": revenue,
        },
    }), 200
