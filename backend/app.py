import os
from pathlib import Path
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import PORT, JWT_SECRET
from database import init_db, is_connected
from routes.auth import auth_bp
from routes.profile import profile_bp
from routes.courses import courses_bp
from routes.chapters import chapters_bp
from routes.leaderboard import leaderboard_bp

def create_app():
    frontend_dist = Path(__file__).resolve().parent.parent / 'frontend' / 'dist'
    app = Flask(__name__, static_folder=str(frontend_dist) if frontend_dist.exists() else None, static_url_path="")

    # CORS configuration
    CORS(app, origins=[
        'http://localhost:5173', 'http://127.0.0.1:5173',
        'http://localhost:5000', 'http://127.0.0.1:5000',
        'http://localhost:3000', 'http://127.0.0.1:3000'
    ], supports_credentials=True)

    # Initialize MongoDB connection
    init_db()

    # Register blueprints
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(profile_bp, url_prefix='/api/profile')
    app.register_blueprint(courses_bp, url_prefix='/api/courses')
    app.register_blueprint(chapters_bp, url_prefix='/api/chapters')
    app.register_blueprint(leaderboard_bp, url_prefix='/api/leaderboard')
    app.register_blueprint(leaderboard_bp, url_prefix='/api', name='api_me')

    @app.route('/api/health', methods=['GET'])
    def health():
        return jsonify({
            'status': 'success',
            'service': 'Cyber Malware Simulator Flask Backend',
            'database': 'mongodb_atlas' if is_connected() else 'resilient_offline_mode',
            'framework': 'Flask 3.1.x + PyMongo'
        })

    # Serve built React frontend if available
    if frontend_dist.exists():
        @app.route('/', defaults={'path': ''})
        @app.route('/<path:path>')
        def serve_frontend(path):
            if path and (frontend_dist / path).exists():
                return send_from_directory(str(frontend_dist), path)
            return send_from_directory(str(frontend_dist), 'index.html')

    return app

if __name__ == '__main__':
    app = create_app()
    print(f"[SERVER] Cyber Malware Simulator Flask backend listening on http://127.0.0.1:{PORT}")
    app.run(host='0.0.0.0', port=PORT, debug=False)
