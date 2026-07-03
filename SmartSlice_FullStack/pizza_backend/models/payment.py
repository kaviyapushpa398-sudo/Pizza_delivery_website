"""
models/payment.py
"""

import uuid
from datetime import datetime
from extensions import db


class Payment(db.Model):
    __tablename__ = "payments"

    payment_id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.order_id"), nullable=False, unique=True)
    payment_status = db.Column(db.Enum("pending", "success", "failed", name="payment_status"),
                                nullable=False, default="pending")
    transaction_id = db.Column(db.String(100), nullable=True)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    payment_date = db.Column(db.TIMESTAMP, default=datetime.utcnow)

    @staticmethod
    def generate_transaction_id():
        return f"TXN-{uuid.uuid4().hex[:12].upper()}"

    def to_dict(self):
        return {
            "payment_id": self.payment_id,
            "order_id": self.order_id,
            "payment_status": self.payment_status,
            "transaction_id": self.transaction_id,
            "amount": float(self.amount),
            "payment_date": self.payment_date.isoformat() if self.payment_date else None,
        }
