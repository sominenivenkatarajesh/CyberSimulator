import random
import secrets
import datetime
import bcrypt

_active_otps = {}

def generate_otp(identifier, purpose='verify'):
    code = f"{random.randint(100000, 999999)}"
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(minutes=10)
    _active_otps[f"{identifier}:{purpose}"] = {
        'code': code,
        'expires_at': expires_at
    }
    return code

def verify_otp(identifier, code, purpose='verify'):
    key = f"{identifier}:{purpose}"
    record = _active_otps.get(key)
    if not record:
        return False, "OTP not requested or expired."
    if datetime.datetime.utcnow() > record['expires_at']:
        _active_otps.pop(key, None)
        return False, "OTP has expired."
    if record['code'] != str(code).strip():
        return False, "Invalid OTP code."
    _active_otps.pop(key, None)
    return True, "Verified"

def generate_secure_otp(key: str, meta: dict = None, ttl_minutes: int = 5, max_attempts: int = 5):
    """
    Generates a cryptographically secure 6-digit OTP using secrets.randbelow,
    stores only its bcrypt hash with a 5-minute expiry and attempt counter.
    """
    code = f"{secrets.randbelow(900000) + 100000}"
    code_hash = bcrypt.hashpw(code.encode('utf-8'), bcrypt.gensalt(10))
    now = datetime.datetime.utcnow()
    _active_otps[key] = {
        'hash': code_hash,
        'expires_at': now + datetime.timedelta(minutes=ttl_minutes),
        'attempts': 0,
        'max_attempts': max_attempts,
        'meta': meta or {},
        'created_at': now
    }
    return code

def verify_secure_otp(key: str, code: str):
    """
    Verifies a 6-digit code against the stored bcrypt hash.
    Returns (success: bool, message: str, attempts_remaining: int, meta: dict).
    """
    record = _active_otps.get(key)
    if not record:
        return False, "No active verification code. Please request a new one.", 0, {}

    if datetime.datetime.utcnow() > record['expires_at']:
        _active_otps.pop(key, None)
        return False, "Verification code has expired. Please request a new code.", 0, {}

    cleaned_code = str(code or '').strip()
    if len(cleaned_code) != 6 or not cleaned_code.isdigit():
        record['attempts'] += 1
        remaining = max(0, record['max_attempts'] - record['attempts'])
        if remaining == 0:
            _active_otps.pop(key, None)
            return False, "Maximum verification attempts exceeded. Please request a new code.", 0, {}
        return False, f"Invalid code. {remaining} attempt{'s' if remaining != 1 else ''} remaining.", remaining, {}

    if bcrypt.checkpw(cleaned_code.encode('utf-8'), record['hash']):
        meta = record.get('meta', {})
        _active_otps.pop(key, None)
        return True, "Verified", record['max_attempts'] - record['attempts'], meta

    record['attempts'] += 1
    remaining = max(0, record['max_attempts'] - record['attempts'])
    if remaining == 0:
        _active_otps.pop(key, None)
        return False, "Maximum verification attempts exceeded. Please request a new code.", 0, {}
    return False, f"Incorrect verification code. {remaining} attempt{'s' if remaining != 1 else ''} remaining.", remaining, {}
