import os
from pathlib import Path
from pymongo import MongoClient
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / '.env'
load_dotenv(dotenv_path=ENV_PATH)

MONGODB_URI = os.environ.get('MONGODB_URI', '')

_db = None
_client = None
_is_connected = False

_in_memory_store = {
    'users': [],
    'courses': [],
    'chapters': [],
    'progress': [],
    'sessions': {},
    'events': [],
    'leaderboard': []
}

def _extract_host(uri: str) -> str:
    try:
        after_at = uri.split('@', 1)[1] if '@' in uri else uri
        return after_at.split('/', 1)[0].split('?', 1)[0]
    except Exception:
        return 'unknown-host'

def init_db():
    global _db, _client, _is_connected
    uri_present = bool(os.environ.get('MONGODB_URI'))
    allow_fallback = os.environ.get('ALLOW_IN_MEMORY_FALLBACK', 'false').lower() == 'true'
    print(f"[DATABASE] backend/.env exists={ENV_PATH.exists()} | MONGODB_URI_loaded={uri_present}")

    if MONGODB_URI and '<cluster-host>' not in MONGODB_URI:
        host = _extract_host(MONGODB_URI)
        db_name = 'cyber_simulator'
        try:
            _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
            _client.admin.command('ping')
            _db = _client.get_database(db_name)
            users_count = _db.users.count_documents({})
            _is_connected = True
            print(f"[DATABASE] MongoDB connected: db={db_name} host={host} | ping=ok | users_count={users_count}")
            return _db
        except Exception as e:
            _is_connected = False
            _db = None
            err_msg = f"Failed to connect to MongoDB Atlas (db={db_name} host={host}): {e}"
            print(f"[DATABASE FATAL] {err_msg}")
            if allow_fallback:
                print("WARNING: running with IN-MEMORY DATABASE — all data will be lost on restart")
                return None
            raise RuntimeError(err_msg)
    else:
        _is_connected = False
        _db = None
        if allow_fallback:
            print("WARNING: running with IN-MEMORY DATABASE — all data will be lost on restart")
            return None
        raise RuntimeError("MONGODB_URI not set in backend/.env and ALLOW_IN_MEMORY_FALLBACK is not enabled.")

def get_db():
    global _db
    return _db

def is_connected():
    return _is_connected

def get_in_memory_store():
    return _in_memory_store
