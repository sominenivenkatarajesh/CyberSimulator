import re
import datetime
from flask import Blueprint, request, jsonify, make_response
from database.connection import get_db, get_in_memory_store
from database.models.user import sanitize_user
from app.utils.crypto import hash_password, check_password, generate_token
from app.middleware.auth import get_current_user_from_req, require_auth
from app.services.otp import generate_secure_otp, verify_secure_otp
from app.services.mailer import send_email
from app.routes.auth import set_session_auth_cookie

profile_bp = Blueprint('profile', __name__)

USERNAME_RE = re.compile(r'^[a-zA-Z0-9_]{3,24}$')
PHONE_RE = re.compile(r'^\+?[0-9\s\-\(\)]{7,20}$')
EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


def _find_user_with_password(username):
    db = get_db()
    if db is not None:
        try:
            rec = db.users.find_one({'username': {'$regex': f'^{re.escape(username)}$', '$options': 'i'}})
            if rec:
                return rec
        except Exception:
            pass
    for u in get_in_memory_store().get('users', []):
        if u.get('username', '').lower() == username.lower():
            return u
    return None


def _update_user_record(current_username, update_fields, inc_fields=None):
    db = get_db()
    update_doc = {'$set': update_fields}
    if inc_fields:
        update_doc['$inc'] = inc_fields

    if db is not None:
        try:
            db.users.update_one({'username': current_username}, update_doc)
        except Exception:
            pass

    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == current_username.lower():
            u.update(update_fields)
            if inc_fields:
                for k, v in inc_fields.items():
                    u[k] = u.get(k, 0) + v


@profile_bp.route('/me', methods=['GET'])
@require_auth
def get_my_profile():
    user = get_current_user_from_req()
    payload = {'success': True, 'user': sanitize_user(user)}
    if user.get('role') == 'admin':
        last_action = None
        db = get_db()
        if db is not None:
            try:
                rec = db.admin_audit_log.find_one(
                    {'adminUsername': user.get('username')},
                    sort=[('timestamp', -1)]
                )
                if rec:
                    last_action = {
                        'action': rec.get('action'),
                        'targetType': rec.get('targetType', ''),
                        'targetId': rec.get('targetId', ''),
                        'timestamp': rec.get('timestamp', ''),
                    }
            except Exception:
                pass
        else:
            logs = [
                l for l in get_in_memory_store().get('admin_audit_log', [])
                if l.get('adminUsername') == user.get('username')
            ]
            if logs:
                rec = logs[0]
                last_action = {
                    'action': rec.get('action'),
                    'targetType': rec.get('targetType', ''),
                    'targetId': rec.get('targetId', ''),
                    'timestamp': rec.get('timestamp', ''),
                }
        payload['lastAdminAction'] = last_action
    return jsonify(payload)


@profile_bp.route('/update', methods=['PUT'])
@require_auth
def update_profile():
    user = get_current_user_from_req()
    current_username = user.get('username')
    data = request.get_json() or {}

    update_fields = {'updatedAt': datetime.datetime.utcnow().isoformat()}

    if 'fullname' in data:
        fullname = str(data.get('fullname', '')).strip()
        if not fullname or len(fullname) < 2 or len(fullname) > 80:
            return jsonify({'success': False, 'error': 'Full name must be between 2 and 80 characters.'}), 400
        update_fields['fullname'] = fullname

    if 'phone' in data:
        phone = str(data.get('phone', '')).strip()
        if phone and not PHONE_RE.match(phone):
            return jsonify({'success': False, 'error': 'Enter a valid phone number (7–20 digits, spaces, +, -, or parentheses).'}), 400
        update_fields['phone'] = phone

    new_username = None
    if 'username' in data:
        candidate = str(data.get('username', '')).strip()
        if not USERNAME_RE.match(candidate):
            return jsonify({
                'success': False,
                'error': 'Username must be 3–24 characters using only letters, numbers, and underscores.'
            }), 400

        if candidate.lower() != current_username.lower():
            db = get_db()
            taken = False
            if db is not None:
                try:
                    existing = db.users.find_one({'username': {'$regex': f'^{re.escape(candidate)}$', '$options': 'i'}})
                    if existing:
                        taken = True
                except Exception:
                    pass
            if not taken:
                for u in get_in_memory_store().get('users', []):
                    if u.get('username', '').lower() == candidate.lower():
                        taken = True
                        break
            if taken:
                return jsonify({'success': False, 'error': 'Username is already taken by another operator.'}), 409

            update_fields['username'] = candidate
            new_username = candidate

    _update_user_record(current_username, update_fields)

    # Cascade username rename to sessions/progress if username changed
    if new_username:
        db = get_db()
        if db is not None:
            try:
                db.sessions.update_many({'username': current_username}, {'$set': {'username': new_username}})
                db.progress.update_many({'username': current_username}, {'$set': {'username': new_username}})
                db.events.update_many({'username': current_username}, {'$set': {'username': new_username}})
            except Exception:
                pass
        store = get_in_memory_store()
        for s in store.get('sessions', {}).values():
            if s.get('username', '').lower() == current_username.lower():
                s['username'] = new_username
        for p in store.get('progress', []):
            if p.get('username', '').lower() == current_username.lower():
                p['username'] = new_username

    user.update(update_fields)
    safe_user = sanitize_user(user)
    resp_payload = {'success': True, 'user': safe_user}

    resp_obj = None
    if new_username:
        new_token = generate_token(user)
        resp_payload['token'] = new_token
        resp_obj = make_response(jsonify(resp_payload))
        set_session_auth_cookie(resp_obj, new_token)
        return resp_obj

    return jsonify(resp_payload)


@profile_bp.route('/email/change-request', methods=['POST'])
@require_auth
def request_email_change():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    new_email = str(data.get('newEmail', '')).strip().lower()

    if not EMAIL_RE.match(new_email):
        return jsonify({'success': False, 'error': 'Please enter a valid email address.'}), 400

    # Generic response to avoid leaking whether another account already owns new_email
    generic_response = {
        'success': True,
        'message': 'If that email address is eligible, a 6-digit verification code has been sent to it.'
    }

    current_email = (user.get('email') or '').strip().lower()
    if new_email == current_email:
        return jsonify(generic_response)

    # Check if another account already uses this email
    email_taken = False
    db = get_db()
    if db is not None:
        try:
            existing = db.users.find_one({'email': {'$regex': f'^{re.escape(new_email)}$', '$options': 'i'}})
            if existing and existing.get('username', '').lower() != user.get('username', '').lower():
                email_taken = True
        except Exception:
            pass
    if not email_taken:
        for u in get_in_memory_store().get('users', []):
            if (u.get('email') or '').strip().lower() == new_email and u.get('username', '').lower() != user.get('username', '').lower():
                email_taken = True
                break

    if not email_taken:
        otp_key = f"email_change:{user.get('username').lower()}:{new_email}"
        code = generate_secure_otp(otp_key, meta={'new_email': new_email}, ttl_minutes=5, max_attempts=5)
        send_email(
            new_email,
            'Confirm your new email address',
            f"Your 6-digit verification code is: {code}\n\nThis code expires in 5 minutes. If you did not request this change, you can ignore this email.",
            email_type='email_change_otp'
        )

    return jsonify(generic_response)


@profile_bp.route('/email/confirm', methods=['POST'])
@require_auth
def confirm_email_change():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    new_email = str(data.get('newEmail', '')).strip().lower()
    code = str(data.get('code', '')).strip()

    if not EMAIL_RE.match(new_email):
        return jsonify({'success': False, 'error': 'Invalid email address.'}), 400

    otp_key = f"email_change:{user.get('username').lower()}:{new_email}"
    valid, msg, remaining, _ = verify_secure_otp(otp_key, code)
    if not valid:
        return jsonify({
            'success': False,
            'error': msg,
            'attemptsRemaining': remaining,
            'expired': remaining == 0
        }), 400

    old_email = user.get('email', '')
    _update_user_record(user.get('username'), {
        'email': new_email,
        'emailVerified': True,
        'updatedAt': datetime.datetime.utcnow().isoformat()
    })
    user['email'] = new_email
    user['emailVerified'] = True

    if old_email and old_email.lower() != new_email:
        send_email(
            old_email,
            'Your account email was changed',
            f"Your account email was changed to {new_email}. If you did not authorize this change, contact support immediately.",
            email_type='email_changed_notice'
        )
    from app.services.security_audit import log_security_event
    log_security_event('email_changed', severity='medium', username=user.get('username', ''), summary=f"@{user.get('username')} updated account email")

    new_token = generate_token(user)
    resp = make_response(jsonify({
        'success': True,
        'message': 'Email address updated and verified.',
        'user': sanitize_user(user),
        'token': new_token
    }))
    set_session_auth_cookie(resp, new_token)
    return resp


@profile_bp.route('/password/change', methods=['POST'])
@require_auth
def change_password_v2():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    current_pass = data.get('currentPassword', '')
    new_pass = data.get('newPassword', '')
    confirm_pass = data.get('confirmPassword')

    if not current_pass or not new_pass:
        return jsonify({'success': False, 'error': 'All password fields are required.'}), 400
    if len(new_pass) < 8:
        return jsonify({'success': False, 'error': 'New password must be at least 8 characters.'}), 400
    if confirm_pass is not None and new_pass != confirm_pass:
        return jsonify({'success': False, 'error': 'New passwords do not match.'}), 400

    current_user_record = _find_user_with_password(username)
    if not current_user_record or not check_password(current_pass, current_user_record.get('password', '')):
        return jsonify({'success': False, 'error': 'Incorrect current password.'}), 400

    hashed = hash_password(new_pass)
    _update_user_record(
        username,
        {'password': hashed, 'updatedAt': datetime.datetime.utcnow().isoformat()},
        inc_fields={'tokenVersion': 1}
    )

    user['tokenVersion'] = user.get('tokenVersion', 0) + 1
    new_token = generate_token(user)

    if user.get('email'):
        send_email(
            user['email'],
            'Your password was changed',
            'Your password was changed. If this wasn\'t you, reset it immediately and contact support.',
            email_type='password_changed'
        )
    from app.services.security_audit import log_security_event
    log_security_event('password_changed', severity='medium', username=username, summary=f"@{username} rotated account password")

    resp = make_response(jsonify({
        'success': True,
        'message': 'Password updated. All other sessions have been signed out.',
        'token': new_token
    }))
    set_session_auth_cookie(resp, new_token)
    return resp


@profile_bp.route('/change-password', methods=['POST'])
@require_auth
def change_password_legacy():
    return change_password_v2()


@profile_bp.route('/2fa/request', methods=['POST'])
@require_auth
def request_2fa_code():
    user = get_current_user_from_req()
    email = user.get('email', '')
    if not email:
        return jsonify({'success': False, 'error': 'A verified email address is required to enable 2FA.'}), 400

    otp_key = f"2fa_enable:{user.get('username').lower()}"
    code = generate_secure_otp(otp_key, ttl_minutes=5, max_attempts=5)
    send_email(
        email,
        'Confirm Two-Factor Authentication',
        f"Your 6-digit verification code to enable Two-Factor Authentication is: {code}\n\nThis code expires in 5 minutes.",
        email_type='2fa_otp'
    )
    return jsonify({'success': True, 'message': f'Verification code dispatched to {email}.'})


@profile_bp.route('/2fa/confirm', methods=['POST'])
@require_auth
def confirm_2fa_enable():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    code = str(data.get('code', '')).strip()

    otp_key = f"2fa_enable:{user.get('username').lower()}"
    valid, msg, remaining, _ = verify_secure_otp(otp_key, code)
    if not valid:
        return jsonify({
            'success': False,
            'error': msg,
            'attemptsRemaining': remaining,
            'expired': remaining == 0
        }), 400

    _update_user_record(user.get('username'), {
        'twoFactorEnabled': True,
        'updatedAt': datetime.datetime.utcnow().isoformat()
    })
    user['twoFactorEnabled'] = True
    from app.services.security_audit import log_security_event
    log_security_event('2fa_enabled', severity='low', username=user.get('username', ''), summary=f"@{user.get('username')} enabled 2FA")
    return jsonify({
        'success': True,
        'message': 'Two-factor authentication enabled.',
        'user': sanitize_user(user)
    })


@profile_bp.route('/2fa', methods=['PUT'])
@require_auth
def toggle_2fa():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    enabled = bool(data.get('enabled', False))
    if enabled:
        return jsonify({'success': False, 'error': 'Enabling 2FA requires email OTP verification.'}), 400

    _update_user_record(user.get('username'), {
        'twoFactorEnabled': False,
        'updatedAt': datetime.datetime.utcnow().isoformat()
    })
    user['twoFactorEnabled'] = False
    from app.services.security_audit import log_security_event
    log_security_event('2fa_disabled', severity='medium', username=user.get('username', ''), summary=f"@{user.get('username')} disabled 2FA")
    return jsonify({
        'success': True,
        'message': 'Two-factor authentication disabled.',
        'user': sanitize_user(user)
    })


@profile_bp.route('/avatar', methods=['POST', 'DELETE'])
@require_auth
def update_avatar():
    user = get_current_user_from_req()
    username = user.get('username')

    if request.method == 'DELETE':
        _update_user_record(username, {'avatar': '', 'updatedAt': datetime.datetime.utcnow().isoformat()})
        user['avatar'] = ''
        return jsonify({'success': True, 'user': sanitize_user(user), 'message': 'Avatar removed.'})

    data = request.get_json() or {}
    avatar = str(data.get('avatar', ''))
    if avatar == '':
        _update_user_record(username, {'avatar': '', 'updatedAt': datetime.datetime.utcnow().isoformat()})
        user['avatar'] = ''
        return jsonify({'success': True, 'user': sanitize_user(user), 'message': 'Avatar removed.'})

    if not re.match(r'^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$', avatar):
        return jsonify({'success': False, 'error': 'Avatar must be a PNG, JPG, or WEBP image.'}), 400

    # Max 3MB encoded (~4MB base64)
    if len(avatar) > 4 * 1024 * 1024:
        return jsonify({'success': False, 'error': 'Avatar image must be 3MB or smaller.'}), 400

    _update_user_record(username, {'avatar': avatar, 'updatedAt': datetime.datetime.utcnow().isoformat()})
    user['avatar'] = avatar
    return jsonify({'success': True, 'user': sanitize_user(user), 'message': 'Avatar updated.'})


@profile_bp.route('/delete', methods=['POST'])
@require_auth
def delete_account():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    confirm_username = str(data.get('username', '')).strip()
    password = data.get('password', '')

    if confirm_username.lower() != username.lower():
        return jsonify({'success': False, 'error': 'Entered username does not match your account.'}), 400

    current_user_record = _find_user_with_password(username)
    if not current_user_record or not check_password(password, current_user_record.get('password', '')):
        return jsonify({'success': False, 'error': 'Incorrect password.'}), 400

    db = get_db()
    if db is not None:
        try:
            db.sessions.delete_many({'username': username})
            db.events.delete_many({'username': username})
            db.snapshots.delete_many({'username': username})
            db.progress.delete_many({'username': username})
            db.users.delete_one({'username': username})
        except Exception:
            pass

    store = get_in_memory_store()
    store.setdefault('deleted_users', set()).add(username.lower())
    store['users'] = [u for u in store.get('users', []) if u.get('username', '').lower() != username.lower()]
    if isinstance(store.get('sessions'), dict):
        to_del = [sid for sid, s in store['sessions'].items() if s.get('username', '').lower() == username.lower()]
        for sid in to_del:
            del store['sessions'][sid]
    store['progress'] = [p for p in store.get('progress', []) if p.get('username', '').lower() != username.lower()]
    from app.services.security_audit import log_security_event
    log_security_event('account_deleted', severity='high', username=username, summary=f"@{username} permanently deleted account")

    resp = make_response(jsonify({'success': True, 'message': 'Account and all associated records permanently purged.'}))
    resp.delete_cookie('cyber_token')
    return resp
