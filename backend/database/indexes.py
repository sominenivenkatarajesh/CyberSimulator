import pymongo

def ensure_indexes(db):
    if db is None:
        return
    try:
        db.users.create_index([('username', pymongo.ASCENDING)], unique=True)
        db.users.create_index([('email', pymongo.ASCENDING)], unique=True)
        db.courses.create_index([('id', pymongo.ASCENDING)], unique=True)
        db.progress.create_index([('username', pymongo.ASCENDING), ('courseId', pymongo.ASCENDING)], unique=True)
        db.sessions.create_index([('sessionId', pymongo.ASCENDING)], unique=True)
        db.sessions.create_index([('userId', pymongo.ASCENDING), ('endedAt', pymongo.ASCENDING)])
        db.sessions.create_index([('username', pymongo.ASCENDING), ('endedAt', pymongo.ASCENDING)])
        db.events.create_index([('sessionId', pymongo.ASCENDING)])
        db.snapshots.create_index([('sessionId', pymongo.ASCENDING)])
        print("[DATABASE] Indexes verified.")
    except Exception as e:
        print(f"[DATABASE] Notice while creating indexes: {e}")
