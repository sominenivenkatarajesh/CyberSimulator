import datetime
import json
from pathlib import Path
from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req
from database.connection import get_db, get_in_memory_store

chapters_bp = Blueprint('chapters', __name__)

DATA_FILE = Path(__file__).resolve().parent.parent.parent / 'database' / 'seed' / 'courses_data.json'
_courses = []

def get_raw_courses():
    global _courses
    if not _courses and DATA_FILE.exists():
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            _courses = json.load(f)
    return _courses

def find_chapter(chapter_id):
    courses = get_raw_courses()
    for course in courses:
        for ch in course.get('chapters', []):
            if ch.get('id') == chapter_id or ch.get('slug') == chapter_id:
                return course, ch
    return None, None

@chapters_bp.route('/<chapter_id>/evaluate-step2', methods=['POST'])
def evaluate_step2(chapter_id):
    course, chapter = find_chapter(chapter_id)
    if not chapter:
        return jsonify({'success': False, 'error': 'Chapter not found'}), 404

    data = request.get_json() or {}
    user_answers = data.get('answers', {})

    exercises = chapter.get('exercises', [])
    correct_count = 0
    feedback = []
    current_user = get_current_user_from_req()
    uname = current_user.get('username') if current_user else None
    now_iso = datetime.datetime.utcnow().isoformat()
    submissions_to_save = []

    for ex in exercises:
        ex_id = ex.get('id')
        user_choice = user_answers.get(ex_id)
        is_correct = (user_choice == ex.get('correctOption'))
        if is_correct:
            correct_count += 1
        feedback.append({
            'id': ex_id,
            'isCorrect': is_correct,
            'correctOption': ex.get('correctOption'),
            'explanation': ex.get('explanation')
        })
        submissions_to_save.append({
            'chapterId': chapter_id,
            'questionId': ex_id,
            'questionText': ex.get('question') or ex.get('prompt') or str(ex_id),
            'isCorrect': bool(is_correct),
            'username': uname,
            'createdAt': now_iso,
        })

    if submissions_to_save:
        db = get_db()
        if db is not None:
            try:
                db.exercise_submissions.insert_many(submissions_to_save)
            except Exception:
                pass
        else:
            get_in_memory_store().setdefault('exercise_submissions', []).extend(submissions_to_save)

    passed = (correct_count == len(exercises)) if exercises else True
    return jsonify({
        'success': True,
        'passed': passed,
        'correctCount': correct_count,
        'totalCount': len(exercises),
        'feedback': feedback
    })

@chapters_bp.route('/<chapter_id>/evaluate-step3', methods=['POST'])
def evaluate_step3(chapter_id):
    course, chapter = find_chapter(chapter_id)
    if not chapter:
        return jsonify({'success': False, 'error': 'Chapter not found'}), 404

    data = request.get_json() or {}
    user_answers = data.get('answers', {})

    questions = chapter.get('practicalQuestions', [])
    correct_count = 0
    feedback = []

    for q in questions:
        q_id = q.get('id')
        user_choice = user_answers.get(q_id)
        is_correct = (user_choice == q.get('correctChoice'))
        if is_correct:
            correct_count += 1
        feedback.append({
            'id': q_id,
            'isCorrect': is_correct,
            'correctChoice': q.get('correctChoice'),
            'explanation': q.get('explanation')
        })

    passed = (correct_count == len(questions)) if questions else True

    # Update progress if passed
    user = get_current_user_from_req()
    if passed and user:
        username = user.get('username')
        db = get_db()
        if db is not None:
            try:
                db.users.update_one({'username': username}, {'$inc': {'score': 250, 'simulationsCompleted': 1}})
            except Exception:
                pass
        store = get_in_memory_store()
        for u in store.get('users', []):
            if u.get('username') == username:
                u['score'] = u.get('score', 0) + 250
                u['simulationsCompleted'] = u.get('simulationsCompleted', 0) + 1

    return jsonify({
        'success': True,
        'passed': passed,
        'scoreAwarded': 250 if passed else 0,
        'feedback': feedback
    })
