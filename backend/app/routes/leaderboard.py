from flask import Blueprint, jsonify
from app.middleware.auth import get_current_user_from_req
from app.services.stats_service import calculate_user_stats
from app.services.learner_intelligence import _compute_xp_tier
from database.connection import get_db, get_in_memory_store

leaderboard_bp = Blueprint('leaderboard', __name__)


def _build_real_leaderboard(current_username=''):
    db = get_db()
    store = get_in_memory_store()
    if db is not None:
        raw_users = list(db.users.find({'disabled': {'$ne': True}}, {'_id': 0, 'username': 1, 'fullname': 1, 'score': 1, 'xp': 1, 'simulationsCompleted': 1, 'streakDays': 1}))
        acc_by_user = {
            r['_id']: round(float(r['avgAcc']), 1)
            for r in db.sessions.aggregate([
                {'$match': {'endedAt': {'$ne': None}, 'accuracy': {'$ne': None}}},
                {'$group': {'_id': '$username', 'avgAcc': {'$avg': '$accuracy'}}},
            ])
            if r.get('_id')
        }
    else:
        raw_users = [dict(u) for u in store.get('users', []) if not u.get('disabled')]
        raw_s = store.get('sessions', {})
        sess_all = list(raw_s.values()) if isinstance(raw_s, dict) else list(raw_s)
        acc_b = {}
        for s in sess_all:
            if s.get('endedAt') and s.get('accuracy') is not None and s.get('username'):
                acc_b.setdefault(s['username'], []).append(float(s['accuracy']))
        acc_by_user = {u: round(sum(v) / len(v), 1) for u, v in acc_b.items() if v}

    rows = []
    for u in raw_users:
        uname = u.get('username') or ''
        xp = max(int(u.get('xp') or 0), int(u.get('score') or 0))
        tier_title, _, _ = _compute_xp_tier(xp)
        avg_acc = acc_by_user.get(uname)
        rows.append({
            'username': uname,
            'operator': u.get('fullname') or uname,
            'clearance': tier_title,
            'score': xp,
            'accuracy': f'{avg_acc}%' if avg_acc is not None else '—',
            'sims': int(u.get('simulationsCompleted') or 0),
            'streakDays': int(u.get('streakDays') or 0),
            'isSelf': bool(current_username and uname.lower() == current_username.lower()),
        })

    rows.sort(key=lambda r: (-r['score'], -r['sims'], r['username'].lower()))
    for idx, r in enumerate(rows, start=1):
        r['rank'] = idx
    return rows


@leaderboard_bp.route('', methods=['GET'])
@leaderboard_bp.route('/', methods=['GET'])
def get_leaderboard():
    user = get_current_user_from_req()
    current_username = user.get('username', '') if user else ''
    board = _build_real_leaderboard(current_username=current_username)
    return jsonify({
        'success': True,
        'leaderboard': board,
        'totalCount': len(board)
    })


@leaderboard_bp.route('/me/rank', methods=['GET'])
def get_my_rank():
    user = get_current_user_from_req()
    username = user.get('username') if user else 'Operator'
    fullname = user.get('fullname') if user else 'Operator'

    if not user:
        return jsonify({
            'success': True,
            'rank': 1,
            'totalOperators': 1,
            'percentile': 'Top 100%',
            'title': 'Recruit',
            'score': 0,
            'accuracy': '—',
            'simulationsCompleted': 0,
            'threatsContained': 0,
            'currentStreak': '0 DAYS',
            'operator': fullname,
            'username': username
        })

    stats = calculate_user_stats(user)
    board = _build_real_leaderboard(current_username=username)
    total_ops = max(1, len(board))
    self_row = next((r for r in board if r.get('isSelf')), None)
    rank = self_row['rank'] if self_row else stats['rank']
    xp = self_row['score'] if self_row else max(int(user.get('xp') or 0), stats['score'])
    tier_title, _, _ = _compute_xp_tier(xp)
    pct_val = max(1, round(((total_ops - rank + 1) / total_ops) * 100)) if total_ops > 1 else 100
    accuracy_str = f"{stats['detectionAccuracy']}%" if stats['detectionAccuracy'] is not None else "—"
    streak_str = f"{stats['streakDays']} DAYS"

    return jsonify({
        'success': True,
        'rank': rank,
        'totalOperators': total_ops,
        'percentile': f'Top {max(1, 101 - pct_val)}%' if total_ops > 1 else 'Rank #1 Active',
        'title': tier_title,
        'score': xp,
        'accuracy': accuracy_str,
        'simulationsCompleted': stats['simulationsCompleted'],
        'threatsContained': stats['threatsContained'],
        'currentStreak': streak_str,
        'operator': fullname,
        'username': username
    })


@leaderboard_bp.route('/me/progress', methods=['GET'])
def get_my_progress():
    user = get_current_user_from_req()
    if not user:
        return jsonify({
            'success': True,
            'score': 0,
            'simulationsCompleted': 0,
            'threatsContained': 0,
            'accuracy': '—',
            'currentStreak': '0 DAYS'
        })

    stats = calculate_user_stats(user)
    accuracy_str = f"{stats['detectionAccuracy']}%" if stats['detectionAccuracy'] is not None else "—"
    streak_str = f"{stats['streakDays']} DAYS"

    return jsonify({
        'success': True,
        'score': max(int(user.get('xp') or 0), stats['score']),
        'simulationsCompleted': stats['simulationsCompleted'],
        'threatsContained': stats['threatsContained'],
        'accuracy': accuracy_str,
        'currentStreak': streak_str
    })
