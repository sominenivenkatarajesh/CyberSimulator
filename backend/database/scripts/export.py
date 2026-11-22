import json
from pathlib import Path
from database.connection import get_db, init_db

def export_collection(collection_name, output_file):
    init_db()
    db = get_db()
    if db is None:
        print("[EXPORT] Database offline.")
        return False
    docs = list(db[collection_name].find({}))
    for d in docs:
        if '_id' in d:
            d['_id'] = str(d['_id'])
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(docs, f, indent=2)
    print(f"[EXPORT] Exported {len(docs)} documents from {collection_name} to {output_file}")
    return True
