import json
from pathlib import Path
from flask import Blueprint, jsonify
from utils import get_current_user_from_req

courses_bp = Blueprint('courses', __name__)

DATA_FILE = Path(__file__).resolve().parent.parent / 'courses_data.json'
_courses = []

def load_courses_data():
    global _courses
    if not _courses and DATA_FILE.exists():
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            _courses = json.load(f)
    return _courses

def sanitize_chapter_for_client(chapter):
    chap = dict(chapter)
    # Strip exercise answers
    if 'exercises' in chap:
        clean_ex = []
        for ex in chap['exercises']:
            ex_copy = dict(ex)
            ex_copy.pop('correctOption', None)
            ex_copy.pop('explanation', None)
            clean_ex.append(ex_copy)
        chap['exercises'] = clean_ex
    # Strip practical question answers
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
def list_courses():
    courses = load_courses_data()
    user = get_current_user_from_req()
    overview = []
    for c in courses:
        overview.append({
            'slug': c.get('slug'),
            'title': c.get('title'),
            'description': c.get('description'),
            'level': c.get('level'),
            'order': c.get('order'),
            'estimatedMinutes': c.get('estimatedMinutes'),
            'badgeName': c.get('badgeName'),
            'chapterCount': len(c.get('chapters', [])),
            'userProgress': 100 if c.get('order') == 1 else 25,
            'userRank': '#1' if user and user.get('username') == 'admin' else '#4'
        })
    return jsonify({'success': True, 'courses': overview})

@courses_bp.route('/<slug>', methods=['GET'])
def get_course_detail(slug):
    courses = load_courses_data()
    course = next((c for c in courses if c.get('slug') == slug), None)
    if not course:
        return jsonify({'success': False, 'error': 'Course not found'}), 404

    course_copy = dict(course)
    course_copy['chapters'] = [sanitize_chapter_for_client(ch) for ch in course.get('chapters', [])]
    return jsonify({'success': True, 'course': course_copy})

@courses_bp.route('/<slug>/chapters/<chapter_id>', methods=['GET'])
def get_chapter(slug, chapter_id):
    courses = load_courses_data()
    course = next((c for c in courses if c.get('slug') == slug), None)
    if not course:
        return jsonify({'success': False, 'error': 'Course not found'}), 404

    chapter = next((ch for ch in course.get('chapters', []) if ch.get('id') == chapter_id or ch.get('slug') == chapter_id), None)
    if not chapter:
        return jsonify({'success': False, 'error': 'Chapter not found'}), 404

    return jsonify({'success': True, 'chapter': sanitize_chapter_for_client(chapter)})
