import json
import datetime
from pathlib import Path
from database.connection import get_db, init_db

BACKUP_DIR = Path(__file__).resolve().parent.parent / 'backups'

def backup_database():
    init_db()
    db = get_db()
    if db is None:
        print("[BACKUP] Database offline. Cannot perform backup.")
        return False
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.datetime.utcnow().strftime('%Y%m%d_%H%M%S')
    target_dir = BACKUP_DIR / f'backup_{timestamp}'
    target_dir.mkdir(parents=True, exist_ok=True)

    collections = ['users', 'courses', 'progress', 'sessions', 'events', 'snapshots', 'leaderboard']
    for coll_name in collections:
        docs = list(db[coll_name].find({}))
        for d in docs:
            if '_id' in d:
                d['_id'] = str(d['_id'])
        with open(target_dir / f'{coll_name}.json', 'w', encoding='utf-8') as f:
            json.dump(docs, f, indent=2)
    print(f"[BACKUP] Successfully backed up collections to {target_dir}")
    return True

if __name__ == '__main__':
    backup_database()
