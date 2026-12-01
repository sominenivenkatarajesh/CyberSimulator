import datetime
import pymongo
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import COURSES_40_DATA

DEFAULT_LEVEL_PRICES = {
    'beginner': 199,
    'intermediate': 399,
    'advanced': 599,
}
ACCESS_DAYS = 120


def seed_course_levels():
    now_iso = datetime.datetime.utcnow().isoformat()
    docs = []
    for c in COURSES_40_DATA:
        slug = c['slug']
        for lvl, price in DEFAULT_LEVEL_PRICES.items():
            docs.append({
                'courseSlug': slug,
                'level': lvl,
                'priceInr': price,
                'accessDays': ACCESS_DAYS,
                'updatedAt': now_iso,
            })

    db = get_db()
    if db is not None:
        try:
            ops = [
                pymongo.UpdateOne(
                    {'courseSlug': d['courseSlug'], 'level': d['level']},
                    {'$setOnInsert': d},
                    upsert=True
                )
                for d in docs
            ]
            if ops:
                db.course_levels.bulk_write(ops, ordered=False)
            print(f"[SEED] Verified {len(docs)} course_levels pricing entries.")
        except Exception as e:
            print(f"[SEED] Notice seeding course_levels: {e}")
    else:
        store = get_in_memory_store()
        if not store.get('course_levels'):
            store['course_levels'] = [dict(d) for d in docs]
