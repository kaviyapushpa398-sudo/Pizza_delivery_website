"""
models/cart.py
"""

import json
from datetime import datetime
from extensions import db


class Cart(db.Model):
    __tablename__ = "cart"

    cart_id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id"), nullable=False)
    pizza_id = db.Column(db.Integer, db.ForeignKey("pizzas.pizza_id"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    customization = db.Column(db.Text, nullable=True)  # JSON string
    created_at = db.Column(db.TIMESTAMP, default=datetime.utcnow)

    pizza = db.relationship("Pizza")

    def to_dict(self):
        custom = json.loads(self.customization) if self.customization else {}
        return {
            "cart_id": self.cart_id,
            "user_id": self.user_id,
            "pizza_id": self.pizza_id,
            "pizza_name": self.pizza.pizza_name if self.pizza else None,
            "image": self.pizza.image if self.pizza else None,
            "quantity": self.quantity,
            "subtotal": float(self.subtotal),
            "unit_price": custom.get("unit_price", float(self.pizza.price) if self.pizza else 0),
            "size": custom.get("size"),
            "sauce": custom.get("sauce"),
            "cheese": custom.get("cheese"),
            "toppings": custom.get("toppings", []),
        }
