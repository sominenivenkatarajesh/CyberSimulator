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

def init_db():
    global _db, _client, _is_connected
    if MONGODB_URI and '<cluster-host>' not in MONGODB_URI:
        try:
            _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=2500)
            _client.admin.command('ping')
            _db = _client.get_database('cyber_simulator')
            _is_connected = True
            print("[DATABASE] MongoDB connected successfully.")
            return _db
        except Exception as e:
            print(f"[DATABASE] Notice: MongoDB connection unavailable ({e}). Operating in resilient mode.")
            _is_connected = False
            _db = None
    else:
        print("[DATABASE] MONGODB_URI not set. Operating in resilient mode.")
        _is_connected = False
        _db = None
    return None

def get_db():
    global _db
    return _db

def is_connected():
    return _is_connected

def get_in_memory_store():
    return _in_memory_store
