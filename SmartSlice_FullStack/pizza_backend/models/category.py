"""
models/category.py
"""

from extensions import db


class Category(db.Model):
    __tablename__ = "categories"

    category_id = db.Column(db.Integer, primary_key=True)
    category_name = db.Column(db.String(100), nullable=False, unique=True)

    pizzas = db.relationship("Pizza", backref="category", cascade="all, delete-orphan")

    def to_dict(self):
        return {"category_id": self.category_id, "category_name": self.category_name}
