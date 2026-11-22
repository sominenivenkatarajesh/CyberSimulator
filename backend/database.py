import pymongo
from pymongo import MongoClient
from config import MONGODB_URI

_db = None
_client = None
_is_connected = False

# In-memory collections fallback for resilient operation
_in_memory_store = {
    'users': [],
    'courses': [],
    'chapters': [],
    'progress': [],
    'leaderboard': []
}

def init_db():
    global _db, _client, _is_connected
    if MONGODB_URI and not '<cluster-host>' in MONGODB_URI:
        try:
            _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=2000)
            _client.admin.command('ping')
            _db = _client.get_database('cyber_simulator')
            _is_connected = True
            print("[DATABASE] MongoDB Atlas connected successfully.")
            return _db
        except Exception as e:
            print(f"[DATABASE] MongoDB connection notice: {e}. Active in resilient offline mode.")
            _is_connected = False
            _db = None
    else:
        print("[DATABASE] MongoDB URI unconfigured. Active in resilient offline mode.")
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
