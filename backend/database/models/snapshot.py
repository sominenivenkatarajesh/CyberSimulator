import datetime

def create_snapshot_doc(session_id, step_index, state_data):
    return {
        'sessionId': session_id,
        'stepIndex': step_index,
        'state': state_data,
        'capturedAt': datetime.datetime.utcnow().isoformat()
    }
