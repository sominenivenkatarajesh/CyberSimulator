from functools import wraps
from flask import request, jsonify
from app.utils.crypto import decode_token, SERVER_BOOT_ID
from database.connection import get_db, get_in_memory_store

def get_current_user_from_req():
    auth_header = request.headers.get('Authorization', '')
    token = ''
    if auth_header.startswith('Bearer '):
        token = auth_header.split(' ', 1)[1].strip()
    elif 'cyber_token' in request.cookies:
        token = request.cookies.get('cyber_token', '')

    if not token:
        return None

    payload = decode_token(token)
    if not payload:
        return None

    # Reject any session token issued before the current server boot
    if payload.get('bootId') != SERVER_BOOT_ID:
        return None

    username = payload.get('username')
    if not username:
        return None

    db = get_db()
    if db is not None:
        try:
            user = db.users.find_one({'username': {'$regex': f'^{username}$', '$options': 'i'}}, {'password': 0})
            if user:
                if payload.get('tokenVersion', 0) != user.get('tokenVersion', 0):
                    return None
                user['_id'] = str(user['_id'])
                return user
        except Exception:
            pass

    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == username.lower():
            if payload.get('tokenVersion', 0) != u.get('tokenVersion', 0):
                return None
            clean = dict(u)
            clean.pop('password', None)
            return clean

    return None

def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = get_current_user_from_req()
        if not user:
            return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401
        if user.get('disabled'):
            return jsonify({'success': False, 'error': 'Account disabled', 'message': 'This account has been suspended.'}), 403
        return f(*args, **kwargs)
    return decorated


def require_admin(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = get_current_user_from_req()
        if not user:
            from app.services.security_audit import log_security_event
            log_security_event('unauthorized_admin_access', severity='high', summary='Unauthenticated request to admin endpoint')
            return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401
        if user.get('disabled'):
            from app.services.security_audit import log_security_event
            log_security_event('suspended_admin_access', severity='high', username=user.get('username', ''), summary='Suspended account blocked from admin endpoint')
            return jsonify({'success': False, 'error': 'Account disabled', 'message': 'This account has been suspended.'}), 403
        if user.get('role') != 'admin':
            from app.services.security_audit import log_security_event
            log_security_event('forbidden_admin_access', severity='high', username=user.get('username', ''), summary='Non-admin user attempted admin access')
            return jsonify({'success': False, 'error': 'Forbidden', 'message': 'Administrator privileges required.'}), 403
        return f(*args, **kwargs)
    return decorated
