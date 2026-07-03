"""
models/__init__.py
Import every model here so that `db.create_all()` (used only as a dev-time
fallback — the real schema comes from database/schema.sql) can see them,
and so other modules can do `from models import User, Pizza, ...`.
"""

from models.user import User
from models.category import Category
from models.pizza import Pizza
from models.cart import Cart
from models.order import Order
from models.order_item import OrderItem
from models.payment import Payment
from models.admin import Admin
from models.contact_message import ContactMessage

__all__ = [
    "User", "Category", "Pizza", "Cart",
    "Order", "OrderItem", "Payment", "Admin", "ContactMessage",
]
