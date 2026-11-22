from flask import Blueprint, jsonify
from database.connection import is_connected

health_bp = Blueprint('health', __name__)

@health_bp.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'success',
        'service': 'Cyber Malware Simulator Flask Backend',
        'database': 'mongodb_atlas' if is_connected() else 'resilient_offline_mode',
        'framework': 'Flask 3.1.x + PyMongo'
    })
