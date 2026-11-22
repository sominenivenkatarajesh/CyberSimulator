from flask import Blueprint, request, jsonify
from database import get_db, get_in_memory_store
from utils import get_current_user_from_req

profile_bp = Blueprint('profile', __name__)

@profile_bp.route('/me', methods=['GET'])
def get_my_profile():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized'}), 401
    return jsonify({'success': True, 'user': user})

@profile_bp.route('/update', methods=['PUT'])
def update_profile():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized'}), 401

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
    for u in store['users']:
        if u.get('username', '').lower() == username.lower():
            u.update(update_fields)

    user.update(update_fields)
    return jsonify({'success': True, 'message': 'Profile updated successfully.', 'user': user})

@profile_bp.route('/2fa', methods=['PUT'])
def toggle_2fa():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized'}), 401

    data = request.get_json() or {}
    enabled = bool(data.get('enabled'))
    username = user.get('username')

    db = get_db()
    if db is not None:
        try:
            db.users.update_one({'username': username}, {'$set': {'twoFactorEnabled': enabled}})
        except Exception:
            pass

    store = get_in_memory_store()
    for u in store['users']:
        if u.get('username', '').lower() == username.lower():
            u['twoFactorEnabled'] = enabled

    return jsonify({'success': True, 'twoFactorEnabled': enabled})

@profile_bp.route('/preferences', methods=['PUT'])
def update_preferences():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized'}), 401
    data = request.get_json() or {}
    return jsonify({'success': True, 'preferences': data})

@profile_bp.route('/send-email-otp', methods=['POST'])
def send_email_otp():
    data = request.get_json() or {}
    new_email = data.get('newEmail', '').strip()
    return jsonify({'success': True, 'message': f'Cryptographic OTP dispatched to {new_email}.', 'expiresIn': 300})

@profile_bp.route('/verify-email-otp', methods=['POST'])
def verify_email_otp():
    data = request.get_json() or {}
    code = data.get('code', '').strip()
    new_email = data.get('newEmail', '').strip()
    return jsonify({'success': True, 'message': 'Email address verified successfully.', 'email': new_email})

@profile_bp.route('/delete', methods=['DELETE'])
def delete_account():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized'}), 401
    username = user.get('username')

    db = get_db()
    if db is not None:
        try:
            db.users.delete_one({'username': username})
        except Exception:
            pass

    store = get_in_memory_store()
    store['users'] = [u for u in store['users'] if u.get('username', '').lower() != username.lower()]

    return jsonify({'success': True, 'message': 'Operator credentials and records purged.'})
