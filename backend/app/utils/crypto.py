import jwt
import bcrypt
import datetime
import secrets
from app.config import JWT_SECRET_KEY

# Unique per-process boot ID: invalidated automatically on every Flask restart
SERVER_BOOT_ID = secrets.token_hex(16)

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(10)
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def check_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False

def generate_token(user_data: dict) -> str:
    payload = {
        'sub': user_data.get('username'),
        'username': user_data.get('username'),
        'fullname': user_data.get('fullname', user_data.get('username')),
        'email': user_data.get('email', ''),
        'role': user_data.get('role', 'learner'),
        'tokenVersion': user_data.get('tokenVersion', 0),
        'bootId': SERVER_BOOT_ID,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm='HS256')

def decode_token(token: str):
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=['HS256'])
    except Exception:
        return None
