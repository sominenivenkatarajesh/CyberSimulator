import os
import datetime
from flask import Blueprint, request, jsonify, make_response
from database.connection import get_db, get_in_memory_store
from database.models.user import create_user_doc, sanitize_user
from app.utils.crypto import hash_password, check_password, generate_token
from app.middleware.auth import get_current_user_from_req
from app.services.mailer import send_email, build_welcome_email
from app.services.otp import generate_secure_otp, verify_secure_otp
from app.services.security_audit import log_security_event
from app.services.stats_service import update_login_streak

auth_bp = Blueprint('auth', __name__)

def set_session_auth_cookie(resp, token):
    """Sets HttpOnly session cookie (no Max-Age/Expires) so it clears when the browser closes."""
    is_https = bool(request.is_secure or request.headers.get('X-Forwarded-Proto', '') == 'https')
    resp.set_cookie(
        'cyber_token',
        token,
        httponly=True,
        samesite='Lax',
        secure=is_https
    )

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    fullname = data.get('fullname', '').strip()
    username = data.get('username', '').strip()
    email = data.get('email', '').strip()
    password = data.get('password', '')

    if not fullname or not username or not email or not password:
        return jsonify({'success': False, 'error': 'All fields are required.'}), 400
    if len(password) < 8:
        return jsonify({'success': False, 'error': 'Password must be at least 8 characters.'}), 400

    hashed_pw = hash_password(password)
    user_doc = create_user_doc(fullname, username, email, hashed_pw)

    db = get_db()
    if db is not None:
        try:
            existing = db.users.find_one({'$or': [{'username': username}, {'email': email}]})
            if existing:
                if existing.get('username', '').lower() == username.lower():
                    return jsonify({'success': False, 'error': 'Codename already taken in security registry.'}), 409
                return jsonify({'success': False, 'error': 'An account with this email already exists.'}), 409
            db.users.insert_one(user_doc)
        except Exception as e:
            print("[AUTH ERROR] DB error:", e)

    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == username.lower():
            return jsonify({'success': False, 'error': 'Codename already taken.'}), 409
        if u.get('email', '').lower() == email.lower():
            return jsonify({'success': False, 'error': 'Email already registered.'}), 409
    store['users'].append(dict(user_doc))

    token = generate_token(user_doc)
    safe_user = sanitize_user(user_doc)

    # Send dark cyber-themed Welcome email strictly to the new user's registered email
    subject, plain_text, html_body = build_welcome_email(
        user_doc['fullname'],
        user_doc['email'],
        user_doc['username']
    )
    send_email(user_doc['email'], subject, plain_text, html_body=html_body, email_type='welcome')

    resp = make_response(jsonify({'success': True, 'token': token, 'user': safe_user}))
    set_session_auth_cookie(resp, token)
    from app.routes.admin_analytics import invalidate_analytics_cache
    invalidate_analytics_cache()
    return resp, 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    identifier = data.get('username', '') or data.get('identifier', '')
    identifier = identifier.strip()
    password = data.get('password', '')

    if not identifier or not password:
        return jsonify({'success': False, 'error': 'Identifier and password are required.'}), 400

    user = None
    db = get_db()
    if db is not None:
        try:
            user = db.users.find_one({
                '$or': [
                    {'username': {'$regex': f'^{identifier}$', '$options': 'i'}},
                    {'email': {'$regex': f'^{identifier}$', '$options': 'i'}}
                ]
            })
        except Exception as e:
            print("[AUTH ERROR] DB login error:", e)

    if not user:
        store = get_in_memory_store()
        for u in store.get('users', []):
            if u.get('username', '').lower() == identifier.lower() or u.get('email', '').lower() == identifier.lower():
                user = u
                break

    if not user:
        log_security_event(
            'login_failed',
            severity='low',
            username=identifier[:60],
            summary='Failed login attempt for unknown identifier',
            details={'reason': 'ACCOUNT_NOT_FOUND'}
        )
        return jsonify({
            'success': False,
            'errorCode': 'ACCOUNT_NOT_FOUND',
            'error': 'No account found with these details.'
        }), 401

    if not check_password(password, user.get('password', '')):
        log_security_event(
            'login_failed',
            severity='medium',
            username=user.get('username', identifier),
            summary=f"Incorrect password entered for @{user.get('username', identifier)}",
            details={'reason': 'INCORRECT_PASSWORD'}
        )
        return jsonify({
            'success': False,
            'errorCode': 'INCORRECT_PASSWORD',
            'error': 'Incorrect password. Try again.'
        }), 401

    if user.get('disabled'):
        log_security_event(
            'login_blocked_suspended',
            severity='high',
            username=user.get('username', identifier),
            summary=f"Suspended account @{user.get('username', identifier)} attempted sign in",
            details={'reason': 'ACCOUNT_DISABLED'}
        )
        return jsonify({
            'success': False,
            'errorCode': 'ACCOUNT_DISABLED',
            'error': 'Your account has been suspended. Contact support.'
        }), 403

    update_login_streak(user)

    token = generate_token(user)
    safe_user = sanitize_user(user)

    resp = make_response(jsonify({'success': True, 'token': token, 'user': safe_user}))
    set_session_auth_cookie(resp, token)
    return resp, 200

@auth_bp.route('/logout', methods=['POST'])
def logout():
    resp = make_response(jsonify({'success': True, 'message': 'Logged out successfully.'}))
    resp.delete_cookie('cyber_token')
    return resp, 200

@auth_bp.route('/me', methods=['GET'])
def get_me():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized'}), 401
    return jsonify({'success': True, 'user': sanitize_user(user)})


@auth_bp.route('/forgot', methods=['POST'])
def forgot_password_request():
    data = request.get_json() or {}
    email = str(data.get('email', '')).strip().lower()
    if not email or '@' not in email:
        return jsonify({'success': False, 'error': 'Please enter a valid email address.'}), 400

    user = None
    db = get_db()
    if db is not None:
        try:
            user = db.users.find_one({'email': {'$regex': f'^{email}$', '$options': 'i'}})
        except Exception:
            pass
    if not user:
        for u in get_in_memory_store().get('users', []):
            if (u.get('email') or '').strip().lower() == email:
                user = u
                break

    if user:
        recipient = user['email']
        code = generate_secure_otp(f"forgot_pw:{recipient.lower()}", ttl_minutes=5, max_attempts=5)
        send_email(
            recipient,
            'Password Reset Verification Code',
            f"Your 6-digit password reset code is: {code}\n\nThis code expires in 5 minutes.",
            email_type='forgot_password_otp'
        )

    return jsonify({
        'success': True,
        'message': 'If an account exists for that email, a verification code has been sent.'
    })


@auth_bp.route('/forgot/reset', methods=['POST'])
def forgot_password_reset():
    data = request.get_json() or {}
    email = str(data.get('email', '')).strip().lower()
    code = str(data.get('code', '')).strip()
    new_password = data.get('newPassword', '')

    if not email or len(new_password) < 8:
        return jsonify({'success': False, 'error': 'Valid email and 8+ character password are required.'}), 400

    valid, msg, remaining, _ = verify_secure_otp(f"forgot_pw:{email}", code)
    if not valid:
        return jsonify({'success': False, 'error': msg, 'attemptsRemaining': remaining}), 400

    hashed = hash_password(new_password)
    db = get_db()
    if db is not None:
        try:
            db.users.update_one(
                {'email': {'$regex': f'^{email}$', '$options': 'i'}},
                {'$set': {'password': hashed, 'updatedAt': datetime.datetime.utcnow().isoformat()}, '$inc': {'tokenVersion': 1}}
            )
        except Exception:
            pass
    for u in get_in_memory_store().get('users', []):
        if (u.get('email') or '').strip().lower() == email:
            u['password'] = hashed
            u['tokenVersion'] = u.get('tokenVersion', 0) + 1

    send_email(
        email,
        'Your password was changed',
        "Your password was reset. If this wasn't you, contact support immediately.",
        email_type='password_reset_confirm'
    )
    log_security_event('password_reset', severity='medium', username=email, summary=f'Password reset completed for {email}')
    return jsonify({'success': True, 'message': 'Password reset successfully. You can now log in.'})
