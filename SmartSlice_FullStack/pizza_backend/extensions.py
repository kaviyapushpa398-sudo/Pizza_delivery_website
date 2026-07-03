"""
extensions.py
Extension instances are created here (not bound to an app yet) so that
models/ and routes/ can import `db` without circular-import problems.
They get bound to the real app inside app.py via init_app().
"""

from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_cors import CORS

db = SQLAlchemy()
jwt = JWTManager()
cors = CORS()
