import json
import datetime
from pathlib import Path
from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req, require_auth
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import COURSES_40_DATA, ALL_40_METADATA, ALL_40_TOPICS

progress_bp = Blueprint('progress', __name__)
TOPICS_BY_ACADEMY = {}
for _t in ALL_40_TOPICS:
    TOPICS_BY_ACADEMY.setdefault(_t['academyId'], []).append(_t)
COURSE_DEFAULT_LEVEL = {c['slug']: c.get('level', 'Intermediate') for c in COURSES_40_DATA}

DATA_FILE = Path(__file__).resolve().parent.parent.parent / 'database' / 'seed' / 'courses_data.json'

def _load_courses_map():
    courses_map = {}
    if DATA_FILE.exists():
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            for c in json.load(f):
                slug = c.get('slug') or c.get('id')
                if slug:
                    courses_map[slug] = c
    return courses_map

STEP_NAMES = ('learn', 'exercises', 'practical', 'simulator')


def _save_step_progress(username, course_id, chapter_id, step_index=1, total_steps=4, is_completed=False, completed_step=None):
    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    store = get_in_memory_store()

    existing = None
    if db is not None:
        try:
            existing = db.progress.find_one({'username': username, 'courseId': course_id})
        except Exception:
            pass
    if not existing:
        for p in store.get('progress', []):
            if p.get('username', '').lower() == username.lower() and p.get('courseId') == course_id:
                existing = p
                break

    completed_chapters = list(existing.get('completedChapters', [])) if existing else []
    chapters_map = dict(existing.get('chapters', {})) if existing and isinstance(existing.get('chapters'), dict) else {}
    ch_entry = dict(chapters_map.get(chapter_id, {s: False for s in STEP_NAMES}))

    # Mark steps completed based on explicit completed_step or step_index progression
    if completed_step in STEP_NAMES:
        ch_entry[completed_step] = True
    for idx, s_name in enumerate(STEP_NAMES, start=1):
        if idx < step_index:
            ch_entry[s_name] = True

    if is_completed:
        for s_name in STEP_NAMES:
            ch_entry[s_name] = True

    if all(ch_entry.get(s) for s in STEP_NAMES) or is_completed:
        if chapter_id not in completed_chapters:
            completed_chapters.append(chapter_id)

    chapters_map[chapter_id] = ch_entry

    prev_step = int(existing.get('lastStepIndex', 1)) if existing and existing.get('chapterId') == chapter_id else 1
    best_step = max(prev_step, step_index)
    if is_completed:
        best_step = total_steps

    update_doc = {
        'username': username,
        'courseId': course_id,
        'chapterId': chapter_id,
        'lastStepIndex': best_step,
        'totalSteps': total_steps,
        'chapters': chapters_map,
        'completedChapters': completed_chapters,
        'completed': is_completed or all(ch_entry.get(s) for s in STEP_NAMES),
        'updatedAt': now_iso,
        'lastUpdated': now_iso
    }

    if db is not None:
        try:
            db.progress.update_one(
                {'username': username, 'courseId': course_id},
                {'$set': update_doc},
                upsert=True
            )
        except Exception as e:
            print("[PROGRESS] DB update notice:", e)

    updated_mem = False
    for p in store.get('progress', []):
        if p.get('username', '').lower() == username.lower() and p.get('courseId') == course_id:
            p.update(update_doc)
            updated_mem = True
            break
    if not updated_mem:
        store.setdefault('progress', []).append(dict(update_doc))

    return update_doc


@progress_bp.route('/progress/step', methods=['POST'])
@require_auth
def record_learning_step():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    course_id = str(data.get('courseSlug') or data.get('courseId') or '').strip()
    chapter_id = str(data.get('chapterId') or '').strip()
    step_index = max(1, int(data.get('stepIndex', 1)))
    total_steps = max(1, int(data.get('totalSteps', 4)))
    is_completed = bool(data.get('completed', False))
    completed_step = data.get('step') or data.get('completedStep')

    if not course_id or not chapter_id:
        return jsonify({'success': False, 'error': 'courseSlug and chapterId are required.'}), 400

    update_doc = _save_step_progress(
        username, course_id, chapter_id,
        step_index=step_index, total_steps=total_steps,
        is_completed=is_completed, completed_step=completed_step
    )
    return jsonify({'success': True, 'progress': update_doc})


@progress_bp.route('/progress/step-complete', methods=['POST'])
@require_auth
def record_step_complete():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    course_id = str(data.get('courseSlug') or data.get('courseId') or '').strip()
    chapter_id = str(data.get('chapterId') or '').strip()
    step_name = str(data.get('step') or '').strip().lower()

    if not course_id or not chapter_id or step_name not in STEP_NAMES:
        return jsonify({'success': False, 'error': 'courseId, chapterId, and valid step are required.'}), 400

    step_idx = STEP_NAMES.index(step_name) + 1
    update_doc = _save_step_progress(
        username, course_id, chapter_id,
        step_index=step_idx, total_steps=4,
        is_completed=(step_name == 'simulator'), completed_step=step_name
    )
    return jsonify({'success': True, 'progress': update_doc})


@progress_bp.route('/me/learning-progress', methods=['GET'])
@require_auth
def get_my_learning_progress():
    user = get_current_user_from_req()
    username = user.get('username')

    db = get_db()
    store = get_in_memory_store()

    records = []
    if db is not None:
        try:
            records = list(db.progress.find({'username': username}))
        except Exception:
            pass
    if not records:
        records = [dict(p) for p in store.get('progress', []) if p.get('username', '').lower() == username.lower()]

    courses_map = _load_courses_map()
    in_progress = []

    for rec in records:
        course_slug = rec.get('courseId') or ''
        if course_slug.startswith('academy:'):
            from app.routes.academy import _compute_academy_aggregates
            aid = course_slug.split(':', 1)[1]
            if aid == 'ransomware-defense':
                aid = 'ransomware'
            meta = ALL_40_METADATA.get(aid)
            if not meta:
                continue
            topics = TOPICS_BY_ACADEMY.get(aid, [])
            total_topics = len(topics)
            completed_set = set(rec.get('completedTopics') or [])
            chapters_map = rec.get('chapters') if isinstance(rec.get('chapters'), dict) else {}
            pct, _, all_six = _compute_academy_aggregates(aid, rec)
            if all_six or (total_topics > 0 and len(completed_set) >= total_topics and pct >= 100):
                continue

            # Resolve exact unfinished topic and unfinished step (1..4)
            target_topic = None
            last_tid = rec.get('lastTopicId')
            if last_tid:
                cand = next((t for t in topics if t['id'] == last_tid), None)
                if cand and cand['id'] not in completed_set:
                    target_topic = cand
            if not target_topic and topics:
                pref_lvl = (rec.get('lastLevel') or '').lower()
                pref_mode = (rec.get('lastMode') or '').lower()
                ordered = sorted(
                    topics,
                    key=lambda t: (
                        0 if (not pref_lvl or t.get('level') == pref_lvl) else 1,
                        0 if (not pref_mode or t.get('mode') == pref_mode) else 1,
                        t.get('order', 999),
                    )
                )
                target_topic = next((t for t in ordered if t['id'] not in completed_set), ordered[0])

            step_num = 1
            if target_topic:
                t_steps = chapters_map.get(target_topic['id'], {})
                step_num = next((i + 1 for i, k in enumerate(STEP_NAMES) if not t_steps.get(k)), 1)
                level_label = (target_topic.get('level') or rec.get('lastLevel') or 'beginner').title()
                mode_label = (target_topic.get('mode') or rec.get('lastMode') or 'attack').title()
                lesson_title = target_topic.get('title', target_topic['id'])
                resume_url = f"/courses/{aid}/topics/{target_topic['id']}?step={step_num}"
                topic_id_out = target_topic['id']
            else:
                level_label = (rec.get('lastLevel') or COURSE_DEFAULT_LEVEL.get(aid, 'Beginner')).title()
                mode_label = (rec.get('lastMode') or 'attack').title()
                lesson_title = meta.get('title', aid)
                resume_url = f"/courses/{aid}"
                topic_id_out = aid

            last_acc = rec.get('lastAccessedAt') or rec.get('updatedAt') or rec.get('lastUpdated') or ''
            in_progress.append({
                'courseSlug': aid,
                'courseTitle': meta.get('title', aid),
                'category': meta.get('category', 'Cybersecurity'),
                'difficulty': level_label,
                'chapterId': topic_id_out,
                'topicId': topic_id_out,
                'chapterTitle': f"{level_label} · {mode_label} Mode",
                'currentChapter': f"{level_label} · {mode_label} Mode",
                'currentLesson': lesson_title,
                'lastStepIndex': step_num,
                'stepNumber': step_num,
                'totalSteps': 4,
                'completedTopics': len(completed_set),
                'totalTopics': total_topics,
                'percentage': pct,
                'lastAccessedAt': last_acc,
                'updatedAt': last_acc,
                'resumeUrl': resume_url,
            })
            continue
        if course_slug == 'ransomware-academy':
            atk_done = len(rec.get('attackModulesDone') or [])
            def_done = len(rec.get('defenseModulesDone') or [])
            if 0 < (atk_done + def_done) < 20:
                pct = round(((atk_done + def_done) / 20) * 100)
                last_acc = rec.get('updatedAt') or rec.get('lastUpdated') or ''
                in_progress.append({
                    'courseSlug': 'ransomware',
                    'courseTitle': 'Ransomware',
                    'category': 'Malware',
                    'difficulty': 'Intermediate',
                    'chapterId': 'academy',
                    'chapterTitle': f'Attack {atk_done}/10 · Defense {def_done}/10',
                    'currentChapter': 'Ransomware Cyber Range',
                    'currentLesson': f'Attack {atk_done}/10 · Defense {def_done}/10',
                    'lastStepIndex': atk_done + def_done,
                    'totalSteps': 20,
                    'completedTopics': atk_done + def_done,
                    'totalTopics': 20,
                    'percentage': pct,
                    'lastAccessedAt': last_acc,
                    'updatedAt': last_acc,
                    'resumeUrl': '/courses/ransomware'
                })
            continue
        course = courses_map.get(course_slug)
        if not course:
            continue

        chapters = course.get('chapters', [])
        total_chapters = max(1, len(chapters))
        completed_chapters = set(rec.get('completedChapters') or [])

        # Skip courses that are 100% finished across all chapters
        if len(completed_chapters) >= total_chapters and rec.get('completed'):
            continue

        chapter_id = rec.get('chapterId') or (chapters[0].get('id') if chapters else '')
        chapter_obj = next((ch for ch in chapters if ch.get('id') == chapter_id), None)
        chapter_title = chapter_obj.get('title') if chapter_obj else chapter_id

        last_step = int(rec.get('lastStepIndex', 1))
        total_steps = max(1, int(rec.get('totalSteps', 4)))

        # Compute overall course percentage combining completed chapters + current chapter steps
        completed_steps_total = (len(completed_chapters) * total_steps) + (0 if chapter_id in completed_chapters else max(1, last_step - 1))
        total_course_steps = total_chapters * total_steps
        pct = min(99, max(10, round((completed_steps_total / total_course_steps) * 100)))

        updated_at = rec.get('updatedAt') or rec.get('lastUpdated') or ''
        in_progress.append({
            'courseSlug': course_slug,
            'courseTitle': course.get('title', course_slug),
            'chapterId': chapter_id,
            'chapterTitle': chapter_title,
            'lastStepIndex': last_step,
            'totalSteps': total_steps,
            'percentage': pct,
            'updatedAt': updated_at,
            'resumeUrl': f"/courses/{course_slug}/chapters/{chapter_id}?step={last_step}"
        })

    in_progress.sort(key=lambda x: x.get('updatedAt') or '', reverse=True)
    return jsonify({'success': True, 'inProgress': in_progress})
