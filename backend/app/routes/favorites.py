import json
from pathlib import Path
from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req, require_auth
from database.connection import get_db, get_in_memory_store

favorites_bp = Blueprint('favorites', __name__)

DATA_FILE = Path(__file__).resolve().parent.parent.parent / 'database' / 'seed' / 'courses_data.json'

SIMULATOR_CATALOG = {
    'trojan': {'id': 'trojan', 'title': 'Trojan Ingress & C2 Beaconing', 'difficulty': 'Beginner', 'time': '5 mins'},
    'ransomware': {'id': 'ransomware', 'title': 'Ransomware Canary & VSS Protection', 'difficulty': 'Intermediate', 'time': '8 mins'},
    'phishing': {'id': 'phishing', 'title': 'Credential Harvesting & Social Engineering', 'difficulty': 'Beginner', 'time': '4 mins'},
    'worm': {'id': 'worm', 'title': 'SMB Lateral Spread & Network Worm', 'difficulty': 'Advanced', 'time': '10 mins'},
    'botnet': {'id': 'botnet', 'title': 'Botnet Swarm Command & Control', 'difficulty': 'Intermediate', 'time': '7 mins'},
    'incident-response': {'id': 'incident-response', 'title': 'Enterprise Incident Command (Full IR Lifecycle)', 'difficulty': 'Advanced', 'time': '12 mins'},
}

def _load_malware_topics():
    topics = {}
    if DATA_FILE.exists():
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            courses = json.load(f)
            for c in courses:
                slug = c.get('slug') or c.get('id')
                if slug:
                    topics[slug] = {
                        'id': slug,
                        'slug': slug,
                        'title': c.get('title', slug),
                        'level': c.get('level', 'Beginner'),
                        'estimatedMinutes': c.get('estimatedMinutes', 30)
                    }
    return topics

@favorites_bp.route('/favorites/toggle', methods=['POST'])
@require_auth
def toggle_favorite():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}
    fav_type = str(data.get('type', '')).strip().lower()
    item_id = str(data.get('itemId', '')).strip()

    if fav_type not in ('malware', 'simulator') or not item_id:
        return jsonify({'success': False, 'error': 'Invalid favorite type or itemId.'}), 400

    field = 'favoritesMalware' if fav_type == 'malware' else 'favoritesSimulators'
    current_list = list(user.get(field) or [])

    if item_id in current_list:
        current_list.remove(item_id)
        favorited = False
    else:
        current_list.append(item_id)
        favorited = True

    db = get_db()
    if db is not None:
        try:
            db.users.update_one({'username': username}, {'$set': {field: current_list}})
        except Exception as e:
            print("[FAVORITES] DB update notice:", e)

    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == username.lower():
            u[field] = list(current_list)

    user[field] = current_list
    return jsonify({
        'success': True,
        'favorited': favorited,
        'favoritesMalware': user.get('favoritesMalware') or [],
        'favoritesSimulators': user.get('favoritesSimulators') or []
    })


@favorites_bp.route('/me/favorites', methods=['GET'])
@require_auth
def get_my_favorites():
    user = get_current_user_from_req()
    fav_malware_ids = list(user.get('favoritesMalware') or [])
    fav_sim_ids = list(user.get('favoritesSimulators') or [])

    topics_map = _load_malware_topics()
    resolved_malware = [topics_map[mid] for mid in fav_malware_ids if mid in topics_map]
    resolved_sims = [SIMULATOR_CATALOG[sid] for sid in fav_sim_ids if sid in SIMULATOR_CATALOG]

    return jsonify({
        'success': True,
        'favoritesMalware': fav_malware_ids,
        'favoritesSimulators': fav_sim_ids,
        'malwareTopics': resolved_malware,
        'simulators': resolved_sims
    })
