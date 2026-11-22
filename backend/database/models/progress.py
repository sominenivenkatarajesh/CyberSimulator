import datetime

def create_progress_doc(username, course_id, completed_chapters=None, score=0):
    return {
        'username': username,
        'courseId': course_id,
        'completedChapters': completed_chapters or [],
        'score': score,
        'lastUpdated': datetime.datetime.utcnow().isoformat()
    }
