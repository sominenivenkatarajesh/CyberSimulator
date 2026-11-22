import json
from pathlib import Path
from flask import Blueprint, request, jsonify
from utils import get_current_user_from_req

chapters_bp = Blueprint('chapters', __name__)

DATA_FILE = Path(__file__).resolve().parent.parent / 'courses_data.json'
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
            'explanation': ex.get('explanation', '')
        })

    total = len(exercises)
    passed = (correct_count >= total * 0.8) or (correct_count >= 4)
    accuracy = round((correct_count / total * 100) if total else 0, 1)

    return jsonify({
        'success': True,
        'passed': passed,
        'correctCount': correct_count,
        'total': total,
        'accuracy': accuracy,
        'feedback': feedback
    })

@chapters_bp.route('/<chapter_id>/evaluate-step3', methods=['POST'])
def evaluate_step3(chapter_id):
    course, chapter = find_chapter(chapter_id)
    if not chapter:
        return jsonify({'success': False, 'error': 'Chapter not found'}), 404

    data = request.get_json() or {}
    user_answers = data.get('answers', {})

    pqs = chapter.get('practicalQuestions', [])
    correct_count = 0
    feedback = []

    for pq in pqs:
        pq_id = pq.get('id')
        user_choice = user_answers.get(pq_id)
        is_correct = (user_choice == pq.get('correctChoice'))
        if is_correct:
            correct_count += 1
        feedback.append({
            'id': pq_id,
            'isCorrect': is_correct,
            'correctChoice': pq.get('correctChoice'),
            'explanation': pq.get('explanation', '')
        })

    total = len(pqs)
    passed = (correct_count == total)
    accuracy = round((correct_count / total * 100) if total else 0, 1)

    return jsonify({
        'success': True,
        'passed': passed,
        'correctCount': correct_count,
        'total': total,
        'accuracy': accuracy,
        'feedback': feedback
    })

@chapters_bp.route('/<chapter_id>/complete-sim', methods=['POST'])
def complete_sim(chapter_id):
    course, chapter = find_chapter(chapter_id)
    if not chapter:
        return jsonify({'success': False, 'error': 'Chapter not found'}), 404

    data = request.get_json() or {}
    elapsed_seconds = data.get('elapsedSeconds', 120)
    hints_used = data.get('hintsUsed', 0)
    failed_attempts = data.get('failedAttempts', 0)
    won = data.get('won', True)

    par_time = chapter.get('parTimeSeconds', 180)
    # Anti-cheat formula
    time_bonus = max(0.5, min(1.5, par_time / max(elapsed_seconds, 30)))
    accuracy_ratio = max(0.4, 1.0 - (failed_attempts * 0.15))
    hint_penalty = hints_used * 50

    base_score = 1000 if won else 300
    calculated_score = max(0, round(base_score * accuracy_ratio * time_bonus - hint_penalty))

    # Determine next chapter to unlock
    next_chapter_id = None
    chapters = course.get('chapters', [])
    for i, ch in enumerate(chapters):
        if (ch.get('id') == chapter_id or ch.get('slug') == chapter_id) and i + 1 < len(chapters):
            next_chapter_id = chapters[i + 1].get('id')
            break

    return jsonify({
        'success': True,
        'won': won,
        'score': calculated_score,
        'timeBonus': round(time_bonus, 2),
        'accuracy': round(accuracy_ratio * 100, 1),
        'hintsUsed': hints_used,
        'nextChapterId': next_chapter_id,
        'badgeUnlocked': won and (next_chapter_id is None)
    })
