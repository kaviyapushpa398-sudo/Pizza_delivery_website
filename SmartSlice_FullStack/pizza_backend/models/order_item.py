"""
models/order_item.py
"""

import json
from extensions import db


class OrderItem(db.Model):
    __tablename__ = "order_items"

    order_item_id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.order_id"), nullable=False)
    pizza_id = db.Column(db.Integer, db.ForeignKey("pizzas.pizza_id"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Numeric(10, 2), nullable=False)  # unit price at time of order
    customization = db.Column(db.Text, nullable=True)     # JSON snapshot

    pizza = db.relationship("Pizza")

    def to_dict(self):
        custom = json.loads(self.customization) if self.customization else {}
        return {
            "order_item_id": self.order_item_id,
            "pizza_id": self.pizza_id,
            "pizza_name": self.pizza.pizza_name if self.pizza else None,
            "image": self.pizza.image if self.pizza else None,
            "quantity": self.quantity,
            "price": float(self.price),
            "size": custom.get("size"),
            "sauce": custom.get("sauce"),
            "cheese": custom.get("cheese"),
            "toppings": custom.get("toppings", []),
        }
