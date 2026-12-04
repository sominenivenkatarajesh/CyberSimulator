import datetime
import uuid
from flask import Blueprint, jsonify, request
from database.connection import get_db, get_in_memory_store
from app.middleware.auth import require_auth, get_current_user_from_req

ratings_bp = Blueprint('ratings', __name__)
VALID_TARGET_TYPES = ('course', 'chapter', 'simulator')


def _has_completed_target(username, target_type, target_id):
    db = get_db()
    if db is not None:
        if target_type == 'simulator':
            sess = db.sessions.find_one({
                'username': username,
                'simulatorId': target_id,
                'endedAt': {'$ne': None}
            })
            return sess is not None
        if target_type == 'chapter':
            prog = db.progress.find_one({
                'username': username,
                'completedChapters': target_id
            })
            return prog is not None
        if target_type == 'course':
            course = db.courses.find_one({'$or': [{'slug': target_id}, {'id': target_id}]}, {'chapters': 1})
            prog = db.progress.find_one({'username': username, 'courseId': {'$in': [target_id, f'academy:{target_id}']}})
            if not prog:
                return False
            if prog.get('courseId', '').startswith('academy:'):
                completed_topics = prog.get('completedTopics') or []
                return len(completed_topics) > 0
            total_ch = len(course.get('chapters', [])) if course else 0
            completed = prog.get('completedChapters', [])
            return total_ch > 0 and len(completed) >= total_ch
        return False

    store = get_in_memory_store()
    if target_type == 'simulator':
        raw_sessions = store.get('sessions', {})
        session_vals = raw_sessions.values() if isinstance(raw_sessions, dict) else raw_sessions
        return any(
            s.get('username') == username and s.get('simulatorId') == target_id and s.get('endedAt')
            for s in session_vals
        )
    if target_type == 'chapter':
        return any(
            p.get('username') == username and target_id in (p.get('completedChapters') or [])
            for p in store.get('progress', [])
        )
    if target_type == 'course':
        return any(
            p.get('username') == username and p.get('courseId') == target_id and len(p.get('completedChapters') or []) > 0
            for p in store.get('progress', [])
        )
    return False


def _get_ratings_for_target(target_type, target_id):
    db = get_db()
    if db is not None:
        docs = list(db.ratings.find({
            'targetType': target_type,
            'targetId': target_id,
            'hidden': {'$ne': True}
        }).sort('updatedAt', -1))
    else:
        docs = [
            r for r in get_in_memory_store().get('ratings', [])
            if r.get('targetType') == target_type and r.get('targetId') == target_id and not r.get('hidden')
        ]
        docs.sort(key=lambda x: x.get('updatedAt', ''), reverse=True)
    return docs


@ratings_bp.route('', methods=['POST'])
@require_auth
def submit_rating():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    target_type = (data.get('targetType') or '').strip().lower()
    target_id = (data.get('targetId') or '').strip()
    comment = (data.get('comment') or '').strip()[:500]
    try:
        stars = int(data.get('stars'))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Stars must be an integer between 1 and 5.'}), 400

    if target_type not in VALID_TARGET_TYPES or not target_id:
        return jsonify({'success': False, 'error': 'Invalid targetType or targetId.'}), 400
    if stars < 1 or stars > 5:
        return jsonify({'success': False, 'error': 'Stars must be between 1 and 5.'}), 400

    if not _has_completed_target(username, target_type, target_id):
        return jsonify({
            'success': False,
            'error': 'Please complete this item at least once before submitting a rating.'
        }), 403

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    if db is not None:
        existing = db.ratings.find_one({
            'username': username,
            'targetType': target_type,
            'targetId': target_id
        })
        if existing:
            db.ratings.update_one(
                {'_id': existing['_id']},
                {'$set': {'stars': stars, 'comment': comment, 'updatedAt': now_iso}}
            )
            rating_id = str(existing['_id'])
        else:
            doc = {
                'targetType': target_type,
                'targetId': target_id,
                'username': username,
                'stars': stars,
                'comment': comment,
                'hidden': False,
                'createdAt': now_iso,
                'updatedAt': now_iso,
            }
            res = db.ratings.insert_one(doc)
            rating_id = str(res.inserted_id)
    else:
        ratings_list = get_in_memory_store().setdefault('ratings', [])
        existing = next((
            r for r in ratings_list
            if r.get('username') == username and r.get('targetType') == target_type and r.get('targetId') == target_id
        ), None)
        if existing:
            existing['stars'] = stars
            existing['comment'] = comment
            existing['updatedAt'] = now_iso
            rating_id = existing['id']
        else:
            rating_id = str(uuid.uuid4())
            ratings_list.insert(0, {
                'id': rating_id,
                'targetType': target_type,
                'targetId': target_id,
                'username': username,
                'stars': stars,
                'comment': comment,
                'hidden': False,
                'createdAt': now_iso,
                'updatedAt': now_iso,
            })

    return jsonify({'success': True, 'ratingId': rating_id, 'stars': stars, 'comment': comment}), 200


@ratings_bp.route('/summary', methods=['GET'])
def ratings_summary():
    target_type = (request.args.get('targetType') or '').strip().lower()
    db = get_db()
    if db is not None:
        q = {'hidden': {'$ne': True}}
        if target_type in VALID_TARGET_TYPES:
            q['targetType'] = target_type
        docs = list(db.ratings.find(q, {'targetType': 1, 'targetId': 1, 'stars': 1}))
    else:
        docs = [
            r for r in get_in_memory_store().get('ratings', [])
            if not r.get('hidden') and (not target_type or r.get('targetType') == target_type)
        ]

    buckets = {}
    for d in docs:
        key = d.get('targetId')
        buckets.setdefault(key, []).append(d.get('stars', 0))

    summaries = {
        k: {'ratingAvg': round(sum(vals) / len(vals), 2), 'ratingCount': len(vals)}
        for k, vals in buckets.items() if vals
    }
    return jsonify({'success': True, 'summaries': summaries})


@ratings_bp.route('/<target_type>/<target_id>', methods=['GET'])
def get_target_ratings(target_type, target_id):
    target_type = (target_type or '').strip().lower()
    if target_type not in VALID_TARGET_TYPES:
        return jsonify({'success': False, 'error': 'Invalid targetType.'}), 400

    docs = _get_ratings_for_target(target_type, target_id)
    count = len(docs)
    avg = round(sum(d.get('stars', 0) for d in docs) / count, 2) if count else 0.0

    current_user = get_current_user_from_req()
    my_rating = None
    can_rate = False
    if current_user:
        uname = current_user.get('username')
        can_rate = _has_completed_target(uname, target_type, target_id)
        mine = next((d for d in docs if d.get('username') == uname), None)
        if mine:
            my_rating = {'stars': mine.get('stars'), 'comment': mine.get('comment', '')}

    reviews = [
        {
            'id': str(d.get('_id', d.get('id', ''))),
            'username': d.get('username'),
            'stars': d.get('stars'),
            'comment': d.get('comment', ''),
            'date': (d.get('updatedAt') or d.get('createdAt') or '')[:10],
        }
        for d in docs[:10]
    ]

    return jsonify({
        'success': True,
        'ratingAvg': avg,
        'ratingCount': count,
        'reviews': reviews,
        'canRate': can_rate,
        'myRating': my_rating,
    })
