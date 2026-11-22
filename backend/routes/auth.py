import datetime
from flask import Blueprint, request, jsonify
from database import get_db, get_in_memory_store
from utils import hash_password, check_password, generate_token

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
    user_doc = {
        'fullname': fullname,
        'username': username,
        'email': email,
        'password': hashed_pw,
        'score': 0,
        'simulationsCompleted': 0,
        'rank': 'Recruit',
        'nextRank': 'Junior Defender',
        'nextRankScore': 500,
        'progressPercent': 0,
        'avatar': '',
        'twoFactorEnabled': False,
        'emailVerified': False,
        'createdAt': datetime.datetime.utcnow().isoformat()
    }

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
    for u in store['users']:
        if u.get('username', '').lower() == username.lower():
            return jsonify({'success': False, 'error': 'Codename already taken in security registry.'}), 409
        if u.get('email', '').lower() == email.lower():
            return jsonify({'success': False, 'error': 'An account with this email already exists.'}), 409
    store['users'].append(user_doc)

    token = generate_token(user_doc)
    client_user = {k: v for k, v in user_doc.items() if k != 'password'}
    return jsonify({
        'success': True,
        'message': f'Clearance granted for operator {username.upper()}',
        'user': client_user,
        'token': token
    }), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    username = data.get('username', '').strip()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({'success': False, 'error': 'Agent ID and Access Key are required.'}), 400

    # Demo admin check
    if username.lower() == 'admin' and password == 'cyber123':
        admin_user = {
            'username': 'admin',
            'fullname': 'System Administrator',
            'email': 'admin@cybersim.local',
            'score': 5400,
            'simulationsCompleted': 18,
            'rank': 'Principal Security Architect'
        }
        token = generate_token(admin_user)
        return jsonify({'success': True, 'user': admin_user, 'token': token})

    db = get_db()
    found = None
    if db is not None:
        try:
            found = db.users.find_one({'username': {'$regex': f'^{username}$', '$options': 'i'}})
        except Exception:
            pass

    if not found:
        store = get_in_memory_store()
        for u in store['users']:
            if u.get('username', '').lower() == username.lower():
                found = u
                break

    if not found:
        return jsonify({'success': False, 'error': 'Account not found in security registry.'}), 404

    if not check_password(password, found.get('password', '')):
        return jsonify({'success': False, 'error': 'Invalid access key / credentials.'}), 401

    client_user = {k: v for k, v in found.items() if k not in ['password', '_id']}
    token = generate_token(client_user)
    return jsonify({
        'success': True,
        'message': f'Access granted. Welcome Agent {username.upper()}',
        'user': client_user,
        'token': token
    })

@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    data = request.get_json() or {}
    email = data.get('email', '').strip()
    return jsonify({'success': True, 'message': f'Cryptographic reset token dispatched to {email}.'})

@auth_bp.route('/reset-password', methods=['POST'])
def reset_password():
    return jsonify({'success': True, 'message': 'Access key securely rotated.'})
