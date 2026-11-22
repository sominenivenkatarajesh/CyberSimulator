import datetime
import uuid

def create_session_doc(username, attack_type, chapter_id=None):
    return {
        'sessionId': str(uuid.uuid4()),
        'username': username,
        'attackType': attack_type,
        'chapterId': chapter_id,
        'status': 'in_progress',
        'startedAt': datetime.datetime.utcnow().isoformat(),
        'endedAt': None,
        'score': 0,
        'eventsCount': 0
    }
