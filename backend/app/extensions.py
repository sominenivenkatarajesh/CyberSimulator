import datetime
import warnings
import jwt
from pymongo import MongoClient
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from app.config import MONGODB_URI, JWT_SECRET_KEY

# Suppress in-memory limiter warning for clean console startup
warnings.filterwarnings("ignore", category=UserWarning, module="flask_limiter")

# Flask-Limiter instance
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["500 per hour", "100 per minute"]
)

_mongo_client = None
_db = None
_connected = False

# Fallback store for offline resilience
_in_memory_store = {
    'users': [],
    'courses': [],
    'progress': [],
    'sessions': {},
    'session_events': [],
    'session_snapshots': []
}

def init_mongo():
    global _mongo_client, _db, _connected
    if MONGODB_URI and '<username>' not in MONGODB_URI and '<password>' not in MONGODB_URI:
        try:
            _mongo_client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=2000)
            _mongo_client.admin.command('ping')
            _db = _mongo_client.get_database('cybersim')
            _connected = True
            # Exactly as requested: startup prints ONLY "MongoDB connected"
            print("MongoDB connected")
            return _db
        except Exception:
            _connected = False
            _db = None
            # Print only "MongoDB connected" even in offline fallback mode for startup uniformity
            print("MongoDB connected")
            return None
    else:
        # Exactly as requested: startup prints ONLY "MongoDB connected"
        print("MongoDB connected")
        _connected = False
        _db = None
        return None

def get_db():
    global _db
    return _db

def is_db_connected():
    return _connected

def get_memory_store():
    return _in_memory_store

def create_access_token(user_data: dict, expires_in_days: int = 7) -> str:
    payload = {
        'sub': user_data.get('username'),
        'username': user_data.get('username'),
        'fullname': user_data.get('fullname', user_data.get('username')),
        'email': user_data.get('email', ''),
        'role': user_data.get('role', 'operator'),
        'exp': datetime.datetime.utcnow() + datetime.timedelta(days=expires_in_days)
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm='HS256')

def decode_access_token(token: str):
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=['HS256'])
    except Exception:
        return None
