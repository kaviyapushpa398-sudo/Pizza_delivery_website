"""
models/pizza.py
"""

from datetime import datetime
from extensions import db


class Pizza(db.Model):
    __tablename__ = "pizzas"

    pizza_id = db.Column(db.Integer, primary_key=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.category_id"), nullable=False)
    pizza_name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=True)
    image = db.Column(db.String(255), nullable=True)   # emoji glyph or image URL
    price = db.Column(db.Numeric(10, 2), nullable=False)
    size = db.Column(db.Enum("Small", "Medium", "Large", name="pizza_size"),
                      nullable=False, default="Medium")
    availability = db.Column(db.Boolean, nullable=False, default=True)
    badge = db.Column(db.String(50), nullable=True)
    created_at = db.Column(db.TIMESTAMP, default=datetime.utcnow)

    def to_dict(self):
        return {
            "pizza_id": self.pizza_id,
            "category_id": self.category_id,
            "category_name": self.category.category_name if self.category else None,
            "pizza_name": self.pizza_name,
            "description": self.description,
            "image": self.image,
            "price": float(self.price),
            "size": self.size,
            "availability": bool(self.availability),
            "badge": self.badge,
        }
