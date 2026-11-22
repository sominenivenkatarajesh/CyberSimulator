from flask import Blueprint, request, jsonify
from database.connection import get_db, get_in_memory_store
from database.models.user import sanitize_user
from app.utils.crypto import hash_password, check_password
from app.middleware.auth import get_current_user_from_req, require_auth
from app.services.otp import generate_otp, verify_otp
from app.services.mailer import send_email

profile_bp = Blueprint('profile', __name__)

@profile_bp.route('/me', methods=['GET'])
@require_auth
def get_my_profile():
    user = get_current_user_from_req()
    return jsonify({'success': True, 'user': sanitize_user(user)})

@profile_bp.route('/update', methods=['PUT'])
@require_auth
def update_profile():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    fullname = data.get('fullname')
    phone = data.get('phone')
    avatar = data.get('avatar')

    update_fields = {}
    if fullname is not None:
        update_fields['fullname'] = fullname
    if phone is not None:
        update_fields['phone'] = phone
    if avatar is not None:
        update_fields['avatar'] = avatar

    username = user.get('username')
    db = get_db()
    if db is not None:
        try:
            db.users.update_one({'username': username}, {'$set': update_fields})
        except Exception:
            pass

    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == username.lower():
            u.update(update_fields)

    user.update(update_fields)
    return jsonify({'success': True, 'user': sanitize_user(user)})

@profile_bp.route('/change-password', methods=['POST'])
@require_auth
def change_password():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    current_pass = data.get('currentPassword', '')
    new_pass = data.get('newPassword', '')

    if len(new_pass) < 8:
        return jsonify({'success': False, 'error': 'New password must be at least 8 characters.'}), 400

    username = user.get('username')
    db = get_db()
    current_user_record = None
    if db is not None:
        current_user_record = db.users.find_one({'username': username})
    if not current_user_record:
        for u in get_in_memory_store().get('users', []):
            if u.get('username') == username:
                current_user_record = u

    if not current_user_record or not check_password(current_pass, current_user_record.get('password', '')):
        return jsonify({'success': False, 'error': 'Current password incorrect.'}), 400

    hashed = hash_password(new_pass)
    if db is not None:
        db.users.update_one({'username': username}, {'$set': {'password': hashed}})
    if current_user_record:
        current_user_record['password'] = hashed

    return jsonify({'success': True, 'message': 'Password rotated successfully.'})

@profile_bp.route('/request-otp', methods=['POST'])
@require_auth
def request_profile_otp():
    user = get_current_user_from_req()
    email = user.get('email', '')
    otp_code = generate_otp(email, purpose='profile_action')
    send_email(email, 'CyberSimulator Verification Code', f'Your verification code is: {otp_code}')
    return jsonify({'success': True, 'message': 'Verification code dispatched.'})

@profile_bp.route('/verify-otp', methods=['POST'])
@require_auth
def verify_profile_otp():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    code = data.get('code', '')
    valid, msg = verify_otp(user.get('email', ''), code, purpose='profile_action')
    if not valid:
        return jsonify({'success': False, 'error': msg}), 400
    return jsonify({'success': True, 'message': 'Verification confirmed.'})
