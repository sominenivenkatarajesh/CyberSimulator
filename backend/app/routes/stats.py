from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req, require_auth
from app.services.stats_service import calculate_user_stats, get_user_timezone
from app.services.learner_intelligence import evaluate_and_build_learner_intelligence
from database.connection import get_db, get_in_memory_store

stats_bp = Blueprint('stats', __name__)

@stats_bp.route('/stats', methods=['GET'])
@stats_bp.route('/me/stats', methods=['GET'])
@require_auth
def get_user_statistics():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401

    req_tz = request.args.get('tz') or request.headers.get('X-Timezone')
    tz_obj, tz_name = get_user_timezone(user, req_tz)

    # If a valid client timezone was passed and differs from user doc, persist it
    if req_tz and req_tz != user.get('timezone') and tz_name == req_tz:
        username = user.get('username')
        db = get_db()
        if db is not None:
            try:
                db.users.update_one({'username': username}, {'$set': {'timezone': req_tz}})
            except Exception as e:
                print("[STATS ROUTE] Timezone update notice:", e)
        store = get_in_memory_store()
        for u in store.get('users', []):
            if u.get('username', '').lower() == username.lower():
                u['timezone'] = req_tz
        user['timezone'] = req_tz

    stats = calculate_user_stats(user, req_tz=tz_name)

    return jsonify({
        'success': True,
        'stats': stats
    })


@stats_bp.route('/intelligence', methods=['GET'])
@stats_bp.route('/me/intelligence', methods=['GET'])
@require_auth
def get_learner_intelligence():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401
    intel = evaluate_and_build_learner_intelligence(user)
    return jsonify({'success': True, **intel})


@stats_bp.route('/achievements', methods=['GET'])
@stats_bp.route('/me/achievements', methods=['GET'])
@require_auth
def get_learner_achievements():
    user = get_current_user_from_req()
    if not user:
        return jsonify({'success': False, 'error': 'Unauthorized', 'message': 'Authentication required.'}), 401
    intel = evaluate_and_build_learner_intelligence(user)
    return jsonify({
        'success': True,
        'summary': intel['summary'],
        'achievements': intel['achievements'],
    })
