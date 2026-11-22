import datetime

def create_event_doc(session_id, username, event_type, payload=None):
    return {
        'sessionId': session_id,
        'username': username,
        'eventType': event_type,
        'payload': payload or {},
        'timestamp': datetime.datetime.utcnow().isoformat()
    }
