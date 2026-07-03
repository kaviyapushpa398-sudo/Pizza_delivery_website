"""
utils/validators.py
Small, dependency-free input validation helpers shared by every route.
"""

import re

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^[0-9+\-\s]{7,20}$")


def is_valid_email(email):
    return bool(email) and bool(EMAIL_RE.match(email.strip()))


def is_valid_phone(phone):
    if not phone:
        return True  # phone is optional in most forms
    return bool(PHONE_RE.match(phone.strip()))


def is_valid_password(password):
    return bool(password) and len(password) >= 6


def require_fields(data, fields):
    """Returns a list of missing/empty required field names."""
    missing = []
    for f in fields:
        value = data.get(f)
        if value is None or (isinstance(value, str) and not value.strip()):
            missing.append(f)
    return missing
