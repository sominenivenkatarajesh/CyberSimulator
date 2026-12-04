import json
from pathlib import Path
from flask import Blueprint, jsonify
from app.middleware.auth import get_current_user_from_req
from app.routes.academy import _compute_academy_aggregates, _load_all_academy_topic_stubs
from app.routes.payments import get_all_courses_access_maps
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import COURSES_40_DATA

courses_bp = Blueprint('courses', __name__)

DATA_FILE = Path(__file__).resolve().parent.parent.parent / 'database' / 'seed' / 'courses_data.json'
_courses = []

def load_courses_data():
    return COURSES_40_DATA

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

STEP_KEYS = ('learn', 'exercises', 'practical', 'simulator')


def _compute_course_progress(course, progress_doc):
    chapters = course.get('chapters', [])
    total_steps = len(chapters) * 4
    if total_steps <= 0 or not progress_doc:
        return 0
    completed_chapters = set(progress_doc.get('completedChapters') or [])
    chapters_map = progress_doc.get('chapters') if isinstance(progress_doc.get('chapters'), dict) else {}
    done_steps = 0
    for ch in chapters:
        chid = ch.get('id') or ch.get('slug')
        if chid in completed_chapters:
            done_steps += 4
        elif chid in chapters_map:
            done_steps += sum(1 for k in STEP_KEYS if chapters_map[chid].get(k))
        elif progress_doc.get('chapterId') == chid:
            done_steps += max(0, min(4, int(progress_doc.get('lastStepIndex', 1)) - 1))
    return min(100, round((done_steps / total_steps) * 100))


def _load_user_progress_map(username):
    if not username:
        return {}
    db = get_db()
    records = []
    if db is not None:
        try:
            records = list(db.progress.find({'username': username}))
        except Exception:
            pass
    if not records:
        records = [
            p for p in get_in_memory_store().get('progress', [])
            if p.get('username', '').lower() == username.lower()
        ]
    return {r.get('courseId'): r for r in records if r.get('courseId')}


@courses_bp.route('', methods=['GET'])
@courses_bp.route('/', methods=['GET'])
def get_courses():
    courses = load_courses_data()
    user = get_current_user_from_req()
    username = user.get('username') if user else None
    user_role = user.get('role', 'learner') if user else 'learner'
    user_score = user.get('score', 0) if user else 0

    progress_map = _load_user_progress_map(username)
    topics_by_course = _load_all_academy_topic_stubs()
    slugs = [c.get('slug') or c.get('id') for c in courses]
    access_by_slug = get_all_courses_access_maps(username, slugs, user_role=user_role)

    sanitized = []
    for c in courses:
        c_copy = dict(c)
        slug = c.get('slug') or c.get('id')
        norm_slug = 'ransomware' if slug == 'ransomware-defense' else slug
        c_copy['chapters'] = []
        ac_prog = progress_map.get(f'academy:{norm_slug}') or progress_map.get(f'academy:{slug}') or {} if user else {}
        overall_pct, combos, _ = _compute_academy_aggregates(
            norm_slug,
            ac_prog,
            topics=topics_by_course.get(norm_slug, []),
        )
        c_copy['chaptersCount'] = c.get('topicsCount', 42)
        c_copy['topicsLabel'] = c.get('topicsLabel', '2 Modes × 3 Levels')
        c_copy['userProgress'] = overall_pct
        c_copy['comboProgress'] = combos
        access_map = access_by_slug.get(slug, {})
        c_copy['accessLevels'] = access_map
        c_copy['unlockedCount'] = sum(1 for v in access_map.values() if v.get('unlocked'))
        c_copy['minPriceInr'] = min((v.get('priceInr', 199) for v in access_map.values()), default=199)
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

    user = get_current_user_from_req()
    progress_map = _load_user_progress_map(user.get('username') if user else None)
    slug = course.get('slug') or course.get('id')
    c_copy = dict(course)
    c_copy['chapters'] = [sanitize_chapter_for_client(ch) for ch in course.get('chapters', [])]
    c_copy['userProgress'] = _compute_course_progress(course, progress_map.get(slug))
    return jsonify({'success': True, 'course': c_copy})

@courses_bp.route('/<course_id>/chapters/<chapter_id>', methods=['GET'])
def get_course_chapter_detail(course_id, chapter_id):
    courses = load_courses_data()
    course = next((c for c in courses if c.get('id') == course_id or c.get('slug') == course_id), None)
    if not course:
        return jsonify({'success': False, 'error': 'Course not found'}), 404

    chapter = next(
        (ch for ch in course.get('chapters', []) if ch.get('id') == chapter_id or ch.get('slug') == chapter_id),
        None
    )
    if not chapter:
        return jsonify({'success': False, 'error': 'Chapter not found'}), 404

    return jsonify({
        'success': True,
        'courseTitle': course.get('title'),
        'courseSlug': course.get('slug'),
        'chapter': sanitize_chapter_for_client(chapter)
    })
