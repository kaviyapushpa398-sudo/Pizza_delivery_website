"""
models/order.py
"""

from datetime import datetime
from extensions import db


class Order(db.Model):
    __tablename__ = "orders"

    order_id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id"), nullable=False)
    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    order_status = db.Column(
        db.Enum("pending", "preparing", "baking", "out-for-delivery", "delivered", "cancelled",
                name="order_status"),
        nullable=False, default="pending",
    )
    payment_method = db.Column(db.Enum("card", "upi", "cod", name="payment_method"), nullable=False)
    delivery_address = db.Column(db.String(255), nullable=False)
    delivery_name = db.Column(db.String(150), nullable=True)
    delivery_phone = db.Column(db.String(20), nullable=True)
    order_date = db.Column(db.TIMESTAMP, default=datetime.utcnow)

    items = db.relationship("OrderItem", backref="order", cascade="all, delete-orphan")
    payment = db.relationship("Payment", backref="order", uselist=False, cascade="all, delete-orphan")

    def to_dict(self, include_items=True):
        data = {
            "order_id": self.order_id,
            "user_id": self.user_id,
            "customer_name": self.delivery_name or (self.user.full_name if self.user else None),
            "phone": self.delivery_phone,
            "total_amount": float(self.total_amount),
            "order_status": self.order_status,
            "payment_method": self.payment_method,
            "delivery_address": self.delivery_address,
            "order_date": self.order_date.isoformat() if self.order_date else None,
        }
        if include_items:
            data["items"] = [i.to_dict() for i in self.items]
        return data
