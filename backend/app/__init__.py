import os
from pathlib import Path
from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
from app.config import FRONTEND_ORIGIN
from app.extensions import init_mongo, limiter
from app.routes.health import health_bp

def create_app():
    dist_folder = Path(__file__).resolve().parent.parent.parent / 'frontend' / 'dist'
    app = Flask(__name__)

    # 1. CORS Configuration limited strictly to frontend origin
    origins = [FRONTEND_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173']
    CORS(app, origins=origins, supports_credentials=True)

    # 2. Database Connection (Prints only "MongoDB connected")
    init_mongo()

    # 3. Rate Limiter
    limiter.init_app(app)

    # 4. API Blueprints
    app.register_blueprint(health_bp)

    # 5. Serve Vite Assets
    if dist_folder.exists():
        @app.route('/assets/<path:filename>')
        def serve_assets(filename):
            return send_from_directory(str(dist_folder / 'assets'), filename)

        @app.route('/')
        def serve_index():
            return send_from_directory(str(dist_folder), 'index.html')

    # 6. Error Handlers
    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({'success': False, 'error': 'Bad Request', 'message': str(e)}), 400

    @app.errorhandler(401)
    def unauthorized(e):
        return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401

    @app.errorhandler(403)
    def forbidden(e):
        return jsonify({'success': False, 'error': 'Forbidden', 'message': 'Access denied.'}), 403

    @app.errorhandler(404)
    def handle_404(e):
        if request.path.startswith('/api/'):
            return jsonify({'success': False, 'error': 'Not Found', 'message': 'The requested resource was not found.'}), 404
        if dist_folder.exists():
            return send_from_directory(str(dist_folder), 'index.html')
        return jsonify({'success': False, 'error': 'Not Found', 'message': 'The requested resource was not found.'}), 404

    @app.errorhandler(429)
    def rate_limit_exceeded(e):
        return jsonify({'success': False, 'error': 'Rate Limit Exceeded', 'message': 'Too many requests. Please slow down.'}), 429

    @app.errorhandler(500)
    def internal_server_error(e):
        return jsonify({'success': False, 'error': 'Internal Server Error', 'message': 'A critical error occurred.'}), 500

    return app
