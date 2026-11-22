def create_course_doc(course_id, title, description, level, estimated_time, chapters=None):
    return {
        'id': course_id,
        'title': title,
        'description': description,
        'level': level,
        'estimatedTime': estimated_time,
        'chapters': chapters or []
    }
