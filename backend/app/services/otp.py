import random
import datetime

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
