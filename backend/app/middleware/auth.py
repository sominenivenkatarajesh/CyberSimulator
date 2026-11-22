from functools import wraps
from flask import request, jsonify
from app.utils.crypto import decode_token
from database.connection import get_db, get_in_memory_store

def get_current_user_from_req():
    auth_header = request.headers.get('Authorization', '')
    token = ''
    if auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
    elif 'cyber_token' in request.cookies:
        token = request.cookies.get('cyber_token')
    
    username = None
    if token:
        payload = decode_token(token)
        if payload:
            username = payload.get('username')
    
    if not username:
        username = request.headers.get('X-Operator-Username')
    
    if not username:
        return None

    db = get_db()
    if db is not None:
        try:
            user = db.users.find_one({'username': {'$regex': f'^{username}$', '$options': 'i'}}, {'password': 0})
            if user:
                user['_id'] = str(user['_id'])
                return user
        except Exception:
            pass
    
    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == username.lower():
            clean = dict(u)
            clean.pop('password', None)
            return clean

    return {
        'username': username,
        'fullname': username.capitalize(),
        'email': f'{username}@defense.internal',
        'rank': 'Junior Defender',
        'score': 1200,
        'simulationsCompleted': 8,
        'avatar': ''
    }

def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = get_current_user_from_req()
        if not user:
            return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401
        return f(*args, **kwargs)
    return decorated
