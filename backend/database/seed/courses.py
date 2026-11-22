import json
from pathlib import Path
from database.connection import get_db

DATA_PATH = Path(__file__).resolve().parent / 'courses_data.json'

def seed_courses():
    db = get_db()
    if not DATA_PATH.exists():
        print("[SEED] courses_data.json not found.")
        return
    with open(DATA_PATH, 'r', encoding='utf-8') as f:
        courses = json.load(f)

    if db is not None:
        try:
            for c in courses:
                db.courses.update_one({'id': c['id']}, {'$set': c}, upsert=True)
            print(f"[SEED] Seeded {len(courses)} courses into MongoDB Atlas.")
        except Exception as e:
            print(f"[SEED] Notice during course seed: {e}")
    return courses
