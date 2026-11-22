import datetime
from flask import Blueprint, request, jsonify, make_response
from database.connection import get_db, get_in_memory_store
from database.models.user import create_user_doc, sanitize_user
from app.utils.crypto import hash_password, check_password, generate_token
from app.middleware.auth import get_current_user_from_req

auth_bp = Blueprint('auth', __name__)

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

    resp = make_response(jsonify({'success': True, 'token': token, 'user': safe_user}))
    resp.set_cookie('cyber_token', token, httponly=True, samesite='Lax', max_age=7*24*3600)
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

    if not user or not check_password(password, user.get('password', '')):
        return jsonify({'success': False, 'error': 'Invalid credentials.'}), 401

    token = generate_token(user)
    safe_user = sanitize_user(user)

    resp = make_response(jsonify({'success': True, 'token': token, 'user': safe_user}))
    resp.set_cookie('cyber_token', token, httponly=True, samesite='Lax', max_age=7*24*3600)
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
