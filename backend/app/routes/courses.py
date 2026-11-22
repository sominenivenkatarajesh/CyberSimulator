import json
from pathlib import Path
from flask import Blueprint, jsonify
from app.middleware.auth import get_current_user_from_req

courses_bp = Blueprint('courses', __name__)

DATA_FILE = Path(__file__).resolve().parent.parent.parent / 'database' / 'seed' / 'courses_data.json'
_courses = []

def load_courses_data():
    global _courses
    if not _courses and DATA_FILE.exists():
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            _courses = json.load(f)
    return _courses

def sanitize_chapter_for_client(chapter):
    chap = dict(chapter)
    if 'exercises' in chap:
        clean_ex = []
        for ex in chap['exercises']:
            ex_copy = dict(ex)
            ex_copy.pop('correctOption', None)
            ex_copy.pop('explanation', None)
            clean_ex.append(ex_copy)
        chap['exercises'] = clean_ex
    if 'practicalQuestions' in chap:
        clean_pq = []
        for pq in chap['practicalQuestions']:
            pq_copy = dict(pq)
            pq_copy.pop('correctChoice', None)
            pq_copy.pop('explanation', None)
            clean_pq.append(pq_copy)
        chap['practicalQuestions'] = clean_pq
    return chap

@courses_bp.route('', methods=['GET'])
@courses_bp.route('/', methods=['GET'])
def get_courses():
    courses = load_courses_data()
    user = get_current_user_from_req()
    user_score = user.get('score', 0) if user else 0

    sanitized = []
    for c in courses:
        c_copy = dict(c)
        c_copy['chapters'] = [sanitize_chapter_for_client(ch) for ch in c.get('chapters', [])]
        c_copy['chaptersCount'] = len(c.get('chapters', []))
        c_copy['userProgress'] = 0
        c_copy['userRank'] = 'Junior Defender' if user_score > 500 else 'Recruit'
        sanitized.append(c_copy)

    return jsonify({
        'success': True,
        'courses': sanitized,
        'count': len(sanitized)
    })

@courses_bp.route('/<course_id>', methods=['GET'])
def get_course_detail(course_id):
    courses = load_courses_data()
    course = next((c for c in courses if c.get('id') == course_id or c.get('slug') == course_id), None)
    if not course:
        return jsonify({'success': False, 'error': 'Course not found'}), 404

    c_copy = dict(course)
    c_copy['chapters'] = [sanitize_chapter_for_client(ch) for ch in course.get('chapters', [])]
    return jsonify({'success': True, 'course': c_copy})
