"""
app.py
Application entry point. Run with:  python app.py
Serves the existing frontend (templates/index.html + static/) AND the REST API.
"""

from flask import Flask, jsonify, render_template
from flask_jwt_extended.exceptions import NoAuthorizationError

from config import Config
from extensions import db, jwt, cors

# Blueprints
from routes.auth_routes import auth_bp
from routes.pizza_routes import pizza_bp
from routes.cart_routes import cart_bp
from routes.order_routes import order_bp
from routes.admin_routes import admin_bp
from routes.contact_routes import contact_bp


def create_app():
    # static_url_path="" serves /static/style.css as just /style.css, matching the
    # original <link href="style.css"> and <script src="app.js"> tags exactly —
    # so the existing HTML never has to be touched.
    app = Flask(__name__, static_folder="static", static_url_path="", template_folder="templates")
    app.config.from_object(Config)

    # --- init extensions ---
    db.init_app(app)
    jwt.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    # --- register blueprints ---
    app.register_blueprint(auth_bp)
    app.register_blueprint(pizza_bp)
    app.register_blueprint(cart_bp)
    app.register_blueprint(order_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(contact_bp)

    # --- serve the existing frontend unchanged ---
    @app.route("/")
    def index():
        return render_template("index.html")

    # --- centralized error handlers so the frontend always gets clean JSON ---
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"success": False, "message": "Resource not found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({"success": False, "message": "Method not allowed"}), 405

    @app.errorhandler(500)
    def server_error(e):
        db.session.rollback()
        return jsonify({"success": False, "message": "Internal server error"}), 500

    @app.errorhandler(NoAuthorizationError)
    def handle_auth_error(e):
        return jsonify({"success": False, "message": "Authentication required. Please log in."}), 401

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
