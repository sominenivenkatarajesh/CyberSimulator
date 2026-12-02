import datetime
import uuid
import random
from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req
from database.connection import get_db, get_in_memory_store

sessions_bp = Blueprint('sessions', __name__)

@sessions_bp.route('/start', methods=['POST'])
def start_session():
    data = request.get_json() or {}
    attack_type = data.get('attackType') or data.get('labId') or 'trojan'
    difficulty = data.get('difficulty') or 'medium'
    seed = data.get('seed') or random.randint(100000, 999999)
    mode = data.get('mode') or 'defense'
    linked_range_id = data.get('linkedRangeInstanceId')
    
    user = get_current_user_from_req()
    username = user.get('username') if user else 'anonymous_trainee'
    user_id = str(user.get('_id')) if user and user.get('_id') else username
    session_id = str(uuid.uuid4())

    session_doc = {
        'sessionId': session_id,
        'userId': user_id,
        'username': username,
        'simulatorId': attack_type,
        'attackType': attack_type,
        'mode': mode,
        'linkedRangeInstanceId': linked_range_id,
        'difficulty': difficulty,
        'seed': seed,
        'status': 'in-progress',
        'startedAt': datetime.datetime.utcnow().isoformat(),
        'endedAt': None,
        'score': 0,
        'accuracy': 100,
        'timeTaken': 0,
        'eventsCount': 0,
        'lastTick': 0
    }

    db = get_db()
    if db is not None:
        try:
            db.sessions.insert_one(session_doc)
        except Exception as e:
            print("[SESSION START ERROR]:", e)

    store = get_in_memory_store()
    if 'sessions' not in store or not isinstance(store['sessions'], dict):
        store['sessions'] = {}
    store['sessions'][session_id] = dict(session_doc)
    store['sessions'][session_id]['events'] = []
    store['sessions'][session_id]['snapshots'] = []

    # Clean out Mongo _id for JSON serialization
    safe_doc = {k: v for k, v in session_doc.items() if k != '_id'}
    return jsonify({
        'success': True,
        'sessionId': session_id,
        'seed': seed,
        'difficulty': difficulty,
        'attackType': attack_type,
        'session': safe_doc
    }), 201

@sessions_bp.route('/<session_id>/events', methods=['POST'])
def record_events_batch(session_id):
    data = request.get_json() or {}
    incoming_events = data.get('events', [])
    incoming_snapshots = data.get('snapshots', [])

    user = get_current_user_from_req()
    username = user.get('username') if user else 'anonymous_trainee'

    db = get_db()
    store = get_in_memory_store()

    # Reject if session not found
    session = None
    if db is not None:
        try:
            session = db.sessions.find_one({'sessionId': session_id})
        except Exception:
            pass
    if not session and 'sessions' in store and session_id in store['sessions']:
        session = store['sessions'][session_id]

    if not session:
        return jsonify({'success': False, 'error': 'Session not found'}), 404

    # Process events
    processed_events = []
    for ev in incoming_events:
        t = ev.get('t', 0)
        # Basic sanity check on tick
        if t < 0:
            continue
        ev_doc = {
            'sessionId': session_id,
            'username': username,
            't': t,
            'stream': ev.get('stream', 'defence'), # 'attack' | 'defence'
            'action': ev.get('action') or ev.get('command') or 'action',
            'target': ev.get('target', ''),
            'detail': ev.get('detail') or ev.get('effect') or '',
            'result': ev.get('result', ''),
            'args': ev.get('args', []),
            'timestamp': datetime.datetime.utcnow().isoformat()
        }
        processed_events.append(ev_doc)

    if processed_events and db is not None:
        try:
            db.events.insert_many(processed_events)
            max_t = max(e['t'] for e in processed_events)
            db.sessions.update_one(
                {'sessionId': session_id},
                {
                    '$inc': {'eventsCount': len(processed_events)},
                    '$max': {'lastTick': max_t},
                    '$set': {'updatedAt': datetime.datetime.utcnow().isoformat()}
                }
            )
        except Exception as e:
            print("[EVENT BATCH ERROR]:", e)

    # In-memory storage sync
    if 'sessions' in store and session_id in store['sessions']:
        store['sessions'][session_id]['events'].extend(processed_events)
        store['sessions'][session_id]['snapshots'].extend(incoming_snapshots)

    return jsonify({
        'success': True,
        'recordedEvents': len(processed_events),
        'recordedSnapshots': len(incoming_snapshots)
    })

@sessions_bp.route('/<session_id>/resume', methods=['GET'])
def resume_session(session_id):
    db = get_db()
    store = get_in_memory_store()

    session = None
    events = []
    if db is not None:
        try:
            session = db.sessions.find_one({'sessionId': session_id})
            events = list(db.events.find({'sessionId': session_id}).sort('t', 1))
        except Exception:
            pass

    if not session and 'sessions' in store and session_id in store['sessions']:
        session = store['sessions'][session_id]
        events = store['sessions'][session_id].get('events', [])

    if not session:
        return jsonify({'success': False, 'error': 'Session not found'}), 404

    safe_session = {k: v for k, v in session.items() if k != '_id'}
    for ev in events:
        if '_id' in ev:
            del ev['_id']

    return jsonify({
        'success': True,
        'session': safe_session,
        'events': events
    })

@sessions_bp.route('/<session_id>/finish', methods=['POST'])
def finish_session(session_id):
    data = request.get_json() or {}
    raw_status = data.get('status', 'won') # 'won' | 'lost'
    duration = max(1, int(data.get('duration', 60)))
    objectives_completed = int(data.get('objectivesCompleted', 0))
    total_objectives = max(1, int(data.get('totalObjectives', 4)))
    mistakes = max(0, int(data.get('mistakes', 0)))
    hints_used = max(0, int(data.get('hintsUsed', 0)))

    db = get_db()
    store = get_in_memory_store()

    session = None
    if db is not None:
        try:
            session = db.sessions.find_one({'sessionId': session_id})
        except Exception:
            pass
    if not session and 'sessions' in store and session_id in store['sessions']:
        session = store['sessions'][session_id]

    if not session:
        return jsonify({'success': False, 'error': 'Session not found'}), 404

    difficulty = session.get('difficulty', 'medium')

    # Server-side score and accuracy computation
    base_scores = {'easy': 1000, 'medium': 1500, 'hard': 2000}
    base = base_scores.get(difficulty, 1500)
    
    obj_factor = objectives_completed / total_objectives
    completion_score = int(obj_factor * 600)
    time_bonus = max(0, 300 - (duration * 2)) if raw_status == 'won' else 0
    penalty = (mistakes * 60) + (hints_used * (30 if difficulty == 'easy' else 75))

    calculated_score = max(100, int(base + completion_score + time_bonus - penalty))
    calculated_accuracy = max(10, min(100, int(100 - (mistakes * 12) - (hints_used * 6))))

    final_status = 'won' if raw_status == 'won' and obj_factor >= 0.75 else 'lost'

    now_iso = datetime.datetime.utcnow().isoformat()
    update_fields = {
        'status': 'completed',
        'result': final_status,
        'endedAt': now_iso,
        'score': calculated_score,
        'accuracy': calculated_accuracy,
        'timeTaken': duration,
        'objectivesCompleted': objectives_completed,
        'mistakes': mistakes,
        'hintsUsed': hints_used
    }

    if db is not None:
        try:
            db.sessions.update_one({'sessionId': session_id}, {'$set': update_fields})
            username = session.get('username')
            if username and username != 'anonymous_trainee':
                already_finished = (session.get('status') == 'completed')
                if not already_finished:
                    db.users.update_one(
                        {'username': username},
                        {
                            '$inc': {'score': calculated_score, 'xp': calculated_score, 'simulationsCompleted': 1},
                            '$set': {'lastActive': now_iso, 'lastActiveAt': now_iso}
                        }
                    )
                    db.xp_ledger.update_one(
                        {'username': username, 'eventKey': f'sim_finish:{session_id}'},
                        {'$setOnInsert': {'username': username, 'eventKey': f'sim_finish:{session_id}', 'points': calculated_score, 'reason': 'Simulation completion', 'createdAt': now_iso}},
                        upsert=True
                    )
        except Exception as e:
            print("[SESSION FINISH ERROR]:", e)

    if 'sessions' in store and session_id in store['sessions']:
        already_finished = (store['sessions'][session_id].get('status') == 'completed')
        store['sessions'][session_id].update(update_fields)
        username = session.get('username')
        if username and username != 'anonymous_trainee' and not already_finished:
            for u in store.get('users', []):
                if u.get('username') == username:
                    u['score'] = u.get('score', 0) + calculated_score
                    u['xp'] = u.get('xp', 0) + calculated_score
                    u['simulationsCompleted'] = u.get('simulationsCompleted', 0) + 1
                    u['lastActive'] = now_iso
                    u['lastActiveAt'] = now_iso
            store.setdefault('xp_ledger', []).append({'username': username, 'eventKey': f'sim_finish:{session_id}', 'points': calculated_score, 'reason': 'Simulation completion', 'createdAt': now_iso})

    from app.routes.admin_analytics import invalidate_analytics_cache
    invalidate_analytics_cache()
    return jsonify({
        'success': True,
        'sessionId': session_id,
        'status': final_status,
        'score': calculated_score,
        'accuracy': calculated_accuracy,
        'timeTaken': duration
    })

@sessions_bp.route('/<session_id>', methods=['GET'])
def get_session_details(session_id):
    db = get_db()
    store = get_in_memory_store()

    session = None
    events = []
    if db is not None:
        try:
            session = db.sessions.find_one({'sessionId': session_id})
            events = list(db.events.find({'sessionId': session_id}).sort('t', 1))
        except Exception:
            pass

    if not session and 'sessions' in store and session_id in store['sessions']:
        session = store['sessions'][session_id]
        events = store['sessions'][session_id].get('events', [])

    if not session:
        return jsonify({'success': False, 'error': 'Session not found'}), 404

    safe_session = {k: v for k, v in session.items() if k != '_id'}
    for ev in events:
        if '_id' in ev:
            del ev['_id']

    return jsonify({
        'success': True,
        'session': safe_session,
        'events': events
    })
