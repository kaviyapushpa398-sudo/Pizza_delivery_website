"""
models/user.py
"""

from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db


class User(db.Model):
    __tablename__ = "users"

    user_id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), nullable=False, unique=True)
    phone = db.Column(db.String(20), nullable=True)
    password = db.Column(db.String(255), nullable=False)  # hashed, never plaintext
    address = db.Column(db.String(255), nullable=True)
    role = db.Column(db.Enum("customer", "admin", name="user_role"),
                      nullable=False, default="customer")
    created_at = db.Column(db.TIMESTAMP, default=datetime.utcnow)

    cart_items = db.relationship("Cart", backref="user", cascade="all, delete-orphan")
    orders = db.relationship("Order", backref="user", cascade="all, delete-orphan")

    # ---- password helpers ----
    def set_password(self, plain_password):
        self.password = generate_password_hash(plain_password, method="pbkdf2:sha256")

    def check_password(self, plain_password):
        return check_password_hash(self.password, plain_password)

    def to_dict(self):
        return {
            "user_id": self.user_id,
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "address": self.address,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
