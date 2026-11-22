from functools import wraps
from flask import request, jsonify

def validate_json(*required_fields):
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            if not request.is_json:
                return jsonify({'success': False, 'error': 'Request body must be JSON'}), 400
            data = request.get_json() or {}
            missing = [field for field in required_fields if not data.get(field)]
            if missing:
                return jsonify({'success': False, 'error': f"Missing required fields: {', '.join(missing)}"}), 400
            return f(*args, **kwargs)
        return wrapper
    return decorator
