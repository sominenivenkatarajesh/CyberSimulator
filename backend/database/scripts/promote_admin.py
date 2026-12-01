"""
One-off CLI script to promote an existing registered user to role='admin'.
Usage:
    python backend/database/scripts/promote_admin.py --identifier <username_or_email>
"""
import argparse
import datetime
import re
import sys
from pathlib import Path

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database.connection import init_db


def promote_user_to_admin(identifier: str) -> int:
    identifier = (identifier or '').strip()
    if not identifier:
        print("[ERROR] --identifier cannot be empty.")
        return 1

    db = init_db()
    if db is None:
        print("[ERROR] Could not connect to MongoDB. Check MONGODB_URI and Network Access.")
        return 1

    escaped = re.escape(identifier)
    user = db.users.find_one({
        '$or': [
            {'username': {'$regex': f'^{escaped}$', '$options': 'i'}},
            {'email': {'$regex': f'^{escaped}$', '$options': 'i'}},
        ]
    })

    if not user:
        print(f"[ERROR] No registered user found matching '{identifier}'.")
        return 1

    if user.get('role') == 'admin':
        print(f"[INFO] User '{user.get('username')}' ({user.get('email')}) is already an admin.")
        return 0

    db.users.update_one(
        {'_id': user['_id']},
        {
            '$set': {
                'role': 'admin',
                'updatedAt': datetime.datetime.utcnow().isoformat()
            }
        }
    )
    print(f"[SUCCESS] Promoted '{user.get('username')}' ({user.get('email')}) to role='admin'.")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Promote a registered user to admin role.")
    parser.add_argument('--identifier', required=True, help="Username or email of the registered user")
    args = parser.parse_args()
    sys.exit(promote_user_to_admin(args.identifier))


if __name__ == '__main__':
    main()
