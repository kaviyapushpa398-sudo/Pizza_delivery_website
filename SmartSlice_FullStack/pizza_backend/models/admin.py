"""
models/admin.py
"""

from datetime import datetime
from extensions import db


class Admin(db.Model):
    __tablename__ = "admin"

    admin_id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.user_id"), nullable=False, unique=True)
    created_at = db.Column(db.TIMESTAMP, default=datetime.utcnow)

    user = db.relationship("User")
