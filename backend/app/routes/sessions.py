from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req
from database.connection import get_db, get_in_memory_store
from database.models.session import create_session_doc
from database.models.event import create_event_doc

sessions_bp = Blueprint('sessions', __name__)

@sessions_bp.route('/start', methods=['POST'])
def start_session():
    data = request.get_json() or {}
    attack_type = data.get('attackType', 'unknown')
    chapter_id = data.get('chapterId')
    user = get_current_user_from_req()
    username = user.get('username') if user else 'anonymous_trainee'

    session_doc = create_session_doc(username, attack_type, chapter_id)
    db = get_db()
    if db is not None:
        try:
            db.sessions.insert_one(session_doc)
        except Exception:
            pass

    return jsonify({'success': True, 'session': session_doc}), 201

@sessions_bp.route('/<session_id>/event', methods=['POST'])
def record_event(session_id):
    data = request.get_json() or {}
    event_type = data.get('eventType', 'action')
    payload = data.get('payload', {})
    user = get_current_user_from_req()
    username = user.get('username') if user else 'anonymous_trainee'

    event_doc = create_event_doc(session_id, username, event_type, payload)
    db = get_db()
    if db is not None:
        try:
            db.events.insert_one(event_doc)
            db.sessions.update_one({'sessionId': session_id}, {'$inc': {'eventsCount': 1}})
        except Exception:
            pass

    return jsonify({'success': True, 'event': event_doc})
