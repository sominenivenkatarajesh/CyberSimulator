from database.connection import get_db, init_db
from database.seed.courses import seed_courses
from database.seed.demo_leaderboard import seed_leaderboard

def reset_database():
    init_db()
    db = get_db()
    if db is None:
        print("[RESET] Database offline.")
        return False
    collections = ['courses', 'progress', 'sessions', 'events', 'snapshots', 'leaderboard']
    for coll in collections:
        db[coll].delete_many({})
    print("[RESET] Cleaned operational collections.")
    seed_courses()
    seed_leaderboard()
    print("[RESET] Reseeded default courses and leaderboard.")
    return True

if __name__ == '__main__':
    reset_database()
