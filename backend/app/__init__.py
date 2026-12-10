import os
from pathlib import Path
from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
from app.config import FRONTEND_ORIGIN
from app.extensions import limiter
from database.connection import init_db, get_db
from database.indexes import ensure_indexes
from database.seed.courses import seed_courses
from database.seed.demo_leaderboard import seed_leaderboard
from database.seed.academy_data import seed_academy_data
from database.seed.academy_topics_data import seed_academy_topics
from database.seed.cyber_courses_catalog import seed_40_courses_and_topics
from database.seed.course_levels import seed_course_levels
from database.seed.detection_questions import seed_detection_questions
from app.services.payment_lifecycle import expire_stale_payments, start_payment_expiry_worker
from app.routes.auth import auth_bp
from app.routes.profile import profile_bp
from app.routes.courses import courses_bp
from app.routes.chapters import chapters_bp
from app.routes.sessions import sessions_bp
from app.routes.leaderboard import leaderboard_bp
from app.routes.stats import stats_bp
from app.routes.favorites import favorites_bp
from app.routes.progress import progress_bp
from app.routes.academy import academy_bp
from app.routes.health import health_bp
from app.routes.admin import admin_bp
from app.routes.contact import contact_bp
from app.routes.ratings import ratings_bp
from app.routes.payments import payments_bp
from app.routes.detection_lab import detection_lab_bp

def create_app():
    dist_folder = Path(__file__).resolve().parent.parent.parent / 'frontend' / 'dist'
    app = Flask(__name__)

    # 1. CORS Configuration limited strictly to frontend origin
    origins = [
        FRONTEND_ORIGIN,
        'http://localhost', 'http://127.0.0.1',
        'http://localhost:5173', 'http://127.0.0.1:5173',
        'http://localhost:5000', 'http://127.0.0.1:5000',
        'http://localhost:3000', 'http://127.0.0.1:3000'
    ]
    CORS(app, origins=origins, supports_credentials=True)

    @app.after_request
    def set_security_headers(response):
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        return response

    # 2. Database Connection
    db = init_db()
    if db is not None:
        ensure_indexes(db)
        seed_courses()
        seed_leaderboard()
        seed_academy_data()
        seed_academy_topics()
    seed_40_courses_and_topics()
    seed_course_levels()
    seed_detection_questions()
    expire_stale_payments(db)
    start_payment_expiry_worker(interval_seconds=30)

    # 3. Rate Limiter
    limiter.init_app(app)

    # 4. API Blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(profile_bp, url_prefix='/api/profile')
    app.register_blueprint(courses_bp, url_prefix='/api/courses')
    app.register_blueprint(chapters_bp, url_prefix='/api/chapters')
    app.register_blueprint(sessions_bp, url_prefix='/api/sessions')
    app.register_blueprint(stats_bp, url_prefix='/api/me')
    app.register_blueprint(stats_bp, url_prefix='/api', name='stats_direct')
    app.register_blueprint(favorites_bp, url_prefix='/api')
    app.register_blueprint(progress_bp, url_prefix='/api')
    app.register_blueprint(academy_bp, url_prefix='/api/academy')
    app.register_blueprint(leaderboard_bp, url_prefix='/api/leaderboard')
    app.register_blueprint(leaderboard_bp, url_prefix='/api', name='api_me')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')
    app.register_blueprint(contact_bp, url_prefix='/api/contact')
    app.register_blueprint(ratings_bp, url_prefix='/api/ratings')
    app.register_blueprint(payments_bp, url_prefix='/api/payments')
    app.register_blueprint(payments_bp, url_prefix='/api/payment', name='payment_singular')
    app.register_blueprint(detection_lab_bp, url_prefix='/api/detection-lab')

    # 5. Serve Vite Assets & Legacy Redirects
    from flask import redirect

    @app.route('/dashboard.html')
    def redirect_dashboard():
        return redirect('/dashboard', code=302)

    @app.route('/index.html')
    @app.route('/login.html')
    def redirect_login():
        return redirect('/login', code=302)

    if dist_folder.exists():
        @app.route('/assets/<path:filename>')
        def serve_assets(filename):
            return send_from_directory(str(dist_folder / 'assets'), filename)

        @app.route('/')
        @app.route('/login')
        @app.route('/register')
        @app.route('/forgot')
        @app.route('/dashboard')
        @app.route('/courses')
        @app.route('/simulators')
        @app.route('/detection-lab')
        @app.route('/profile')
        @app.route('/leaderboard')
        @app.route('/settings')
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
            return send_from_directory(str(dist_folder), 'index.html'), 200
        return jsonify({'success': False, 'error': 'Not Found', 'message': 'The requested resource was not found.'}), 404

    @app.errorhandler(429)
    def rate_limit_exceeded(e):
        return jsonify({'success': False, 'error': 'Rate Limit Exceeded', 'message': 'Too many requests. Please slow down.'}), 429

    @app.errorhandler(500)
    def internal_error(e):
        app.logger.exception('Unhandled 500 error on %s %s: %s', request.method, request.path, e)
        return jsonify({'success': False, 'error': 'Internal Server Error', 'message': 'An unexpected error occurred.'}), 500

    return app
