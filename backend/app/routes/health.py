from flask import Blueprint, jsonify
from app.extensions import is_db_connected

health_bp = Blueprint('health', __name__)

@health_bp.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'success',
        'service': 'Cyber Malware Simulator',
        'database': 'connected' if is_db_connected() else 'fallback_memory',
        'rateLimiting': 'active',
        'security': 'sandbox_protected'
    }), 200
