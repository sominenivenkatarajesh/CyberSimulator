import datetime
import random
import uuid
from flask import Blueprint, jsonify, request
from app.middleware.auth import get_current_user_from_req, require_auth
from app.services.detection_badges import (
    get_combo_leaderboard,
    get_user_badges,
    recompute_combo_badges,
)
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import COURSES_40_DATA, ALL_40_METADATA
from database.seed.detection_questions import get_detection_questions_bank

detection_lab_bp = Blueprint('detection_lab', __name__)

VALID_LEVELS = ('beginner', 'intermediate', 'advanced')
VALID_MODES = ('attack', 'defense')
DEFAULT_QUESTION_COUNT = 10
MIN_QUESTION_COUNT = 5
MAX_QUESTION_COUNT = 30
SECONDS_PER_QUESTION = 60
MAX_RECENT_ATTEMPTS_TRACKED = 3
MAX_SEEN_IDS_CAPPED = 90
PASS_THRESHOLD_PERCENT = 70


def _get_detection_progress(username, course_id, level, mode):
    db = get_db()
    if db is not None:
        return db.detection_progress.find_one(
            {'username': username, 'courseId': course_id, 'level': level, 'mode': mode},
            {'_id': 0},
        ) or {}
    for rec in get_in_memory_store().get('detection_progress', []):
        if (
            rec.get('username') == username
            and rec.get('courseId') == course_id
            and rec.get('level') == level
            and rec.get('mode') == mode
        ):
            return dict(rec)
    return {}


def _save_detection_progress(user_id, username, course_id, level, mode, attempt_id, picked_ids, now_iso):
    existing = _get_detection_progress(username, course_id, level, mode)
    recent_attempts = list(existing.get('recentAttempts') or [])
    recent_attempts.append({
        'attemptId': attempt_id,
        'questionIds': list(picked_ids),
        'startedAt': now_iso,
    })
    recent_attempts = recent_attempts[-MAX_RECENT_ATTEMPTS_TRACKED:]

    seen_ordered = []
    seen_set = set()
    for att in recent_attempts:
        for qid in att.get('questionIds') or []:
            if qid not in seen_set:
                seen_set.add(qid)
                seen_ordered.append(qid)
    seen_ordered = seen_ordered[-MAX_SEEN_IDS_CAPPED:]

    doc = {
        'userId': user_id,
        'username': username,
        'courseId': course_id,
        'level': level,
        'mode': mode,
        'recentAttempts': recent_attempts,
        'seenQuestionIds': seen_ordered,
        'updatedAt': now_iso,
    }
    db = get_db()
    if db is not None:
        db.detection_progress.update_one(
            {'username': username, 'courseId': course_id, 'level': level, 'mode': mode},
            {'$set': doc},
            upsert=True,
        )
    else:
        store = get_in_memory_store()
        plist = store.setdefault('detection_progress', [])
        for idx, rec in enumerate(plist):
            if (
                rec.get('username') == username
                and rec.get('courseId') == course_id
                and rec.get('level') == level
                and rec.get('mode') == mode
            ):
                plist[idx] = doc
                return doc
        plist.append(doc)
    return doc


def _select_questions_no_repeat(pool, progress_doc, q_count):
    """
    Pick q_count questions excluding recently seen IDs.
    If unseen < q_count, fall back to repeats from the OLDEST tracked attempts first.
    """
    rng = random.SystemRandom()
    by_id = {q['id']: q for q in pool}
    recent_attempts = list(progress_doc.get('recentAttempts') or [])

    # Track the most recent attempt index each question appeared in (0 = oldest)
    latest_attempt_idx = {}
    for idx, att in enumerate(recent_attempts):
        for qid in att.get('questionIds') or []:
            if qid in by_id:
                latest_attempt_idx[qid] = idx

    # Include any direct seenQuestionIds that may not be in recentAttempts
    for qid in progress_doc.get('seenQuestionIds') or []:
        if qid in by_id and qid not in latest_attempt_idx:
            latest_attempt_idx[qid] = -1

    unseen = [q for q in pool if q['id'] not in latest_attempt_idx]
    rng.shuffle(unseen)

    chosen = list(unseen[:q_count])
    chosen_ids = {q['id'] for q in chosen}
    reused_count = 0

    if len(chosen) < q_count:
        # Group seen questions by their age bucket ascending (oldest first)
        buckets = {}
        for qid, age_idx in latest_attempt_idx.items():
            if qid not in chosen_ids:
                buckets.setdefault(age_idx, []).append(by_id[qid])
        for age_idx in sorted(buckets.keys()):
            tier = buckets[age_idx]
            rng.shuffle(tier)
            for q in tier:
                if len(chosen) >= q_count:
                    break
                chosen.append(q)
                chosen_ids.add(q['id'])
                reused_count += 1
            if len(chosen) >= q_count:
                break

    option_orders = {}
    sanitized = []
    for q in chosen:
        opts = list(q.get('options') or [])
        rng.shuffle(opts)
        option_orders[q['id']] = opts
        sanitized.append(_sanitize_exam_question(q, options_override=opts))

    meta = {
        'seenPoolCount': len(latest_attempt_idx),
        'unseenSelectedCount': q_count - reused_count,
        'reusedOldestCount': reused_count,
        'optionOrders': option_orders,
    }
    return chosen, sanitized, meta


def _norm_course_id(course_id):
    cid = (course_id or '').strip().lower()
    if cid == 'ransomware-defense':
        return 'ransomware'
    return cid


def _clamp_question_count(raw_val):
    try:
        n = int(raw_val)
    except (TypeError, ValueError):
        n = DEFAULT_QUESTION_COUNT
    return max(MIN_QUESTION_COUNT, min(MAX_QUESTION_COUNT, n))


def _load_combo_questions(course_id, level, mode):
    db = get_db()
    if db is not None:
        docs = list(
            db.detection_questions.find(
                {'courseId': course_id, 'level': level, 'mode': mode},
                {'_id': 0},
            )
        )
        return docs
    store = get_in_memory_store()
    source = store.get('detection_questions')
    if source is None:
        source = get_detection_questions_bank()
    return [
        dict(q)
        for q in source
        if q.get('courseId') == course_id and q.get('level') == level and q.get('mode') == mode
    ]


def _count_combo_questions(course_id, level, mode):
    db = get_db()
    if db is not None:
        return db.detection_questions.count_documents({'courseId': course_id, 'level': level, 'mode': mode})
    return len(_load_combo_questions(course_id, level, mode))


def _sanitize_exam_question(q, options_override=None):
    return {
        'id': q.get('id'),
        'courseId': q.get('courseId'),
        'level': q.get('level'),
        'mode': q.get('mode'),
        'topic': q.get('topic'),
        'type': q.get('type'),
        'prompt': q.get('prompt'),
        'options': list(options_override if options_override is not None else (q.get('options') or [])),
    }


@detection_lab_bp.route('/courses', methods=['GET'])
@require_auth
def list_detection_courses():
    db = get_db()
    counts_by_course = {}
    if db is not None:
        pipeline = [
            {'$group': {'_id': {'courseId': '$courseId', 'level': '$level', 'mode': '$mode'}, 'count': {'$sum': 1}}}
        ]
        for row in db.detection_questions.aggregate(pipeline):
            gid = row.get('_id') or {}
            cid = gid.get('courseId')
            lvl = gid.get('level')
            md = gid.get('mode')
            if cid and lvl and md:
                counts_by_course.setdefault(cid, {})[f'{lvl}:{md}'] = int(row.get('count') or 0)
    else:
        store = get_in_memory_store()
        source = store.get('detection_questions')
        if source is None:
            source = get_detection_questions_bank()
        for q in source:
            cid = q.get('courseId')
            lvl = q.get('level')
            md = q.get('mode')
            if cid and lvl and md:
                c_map = counts_by_course.setdefault(cid, {})
                key = f'{lvl}:{md}'
                c_map[key] = c_map.get(key, 0) + 1

    out = []
    for c in COURSES_40_DATA:
        slug = c.get('slug') or c.get('id')
        combo_counts = counts_by_course.get(slug, {})
        total_q = sum(combo_counts.values())
        meta = ALL_40_METADATA.get(slug, {})
        out.append({
            'id': slug,
            'slug': slug,
            'title': c.get('title'),
            'category': c.get('category'),
            'level': c.get('level'),
            'description': c.get('description'),
            'bookReferences': c.get('bookReferences', []),
            'comboCounts': combo_counts,
            'totalQuestions': total_q,
            'levels': meta.get('levels', []),
            'modes': meta.get('modes', []),
        })
    return jsonify({'success': True, 'courses': out, 'count': len(out)})


@detection_lab_bp.route('/pool-check', methods=['GET'])
@require_auth
def check_question_pool():
    course_id = _norm_course_id(request.args.get('course') or request.args.get('courseId'))
    level = (request.args.get('level') or '').strip().lower()
    mode = (request.args.get('mode') or '').strip().lower()
    req_count = _clamp_question_count(request.args.get('count', DEFAULT_QUESTION_COUNT))

    if course_id not in ALL_40_METADATA:
        return jsonify({'success': False, 'error': 'Unknown course.'}), 404
    if level not in VALID_LEVELS or mode not in VALID_MODES:
        return jsonify({'success': False, 'error': 'Valid level and mode are required.'}), 400

    available = _count_combo_questions(course_id, level, mode)
    sufficient = available >= req_count
    return jsonify({
        'success': True,
        'courseId': course_id,
        'level': level,
        'mode': mode,
        'availableCount': available,
        'requiredCount': req_count,
        'sufficient': sufficient,
        'message': '' if sufficient else 'Not enough questions available yet for this combination.',
    })


@detection_lab_bp.route('/start', methods=['POST'])
@require_auth
def start_detection_exam():
    user = get_current_user_from_req()
    data = request.get_json() or {}
    course_id = _norm_course_id(data.get('courseId') or data.get('course'))
    level = (data.get('level') or '').strip().lower()
    mode = (data.get('mode') or '').strip().lower()
    q_count = _clamp_question_count(data.get('questionCount', DEFAULT_QUESTION_COUNT))

    if course_id not in ALL_40_METADATA:
        return jsonify({'success': False, 'error': 'Unknown course.'}), 404
    if level not in VALID_LEVELS or mode not in VALID_MODES:
        return jsonify({'success': False, 'error': 'Valid level and mode are required.'}), 400

    pool = _load_combo_questions(course_id, level, mode)
    if len(pool) < q_count:
        return jsonify({
            'success': False,
            'error': 'INSUFFICIENT_QUESTIONS',
            'message': 'Not enough questions available yet for this combination.',
            'availableCount': len(pool),
            'requiredCount': q_count,
        }), 400

    user_id = str(user.get('_id') or user.get('username'))
    username = user.get('username')
    progress_doc = _get_detection_progress(username, course_id, level, mode)
    selected, sanitized_questions, sel_meta = _select_questions_no_repeat(pool, progress_doc, q_count)

    attempt_id = str(uuid.uuid4())
    now_iso = datetime.datetime.utcnow().isoformat()
    time_limit_sec = q_count * SECONDS_PER_QUESTION
    picked_ids = [q['id'] for q in selected]

    _save_detection_progress(user_id, username, course_id, level, mode, attempt_id, picked_ids, now_iso)

    exam_session = {
        'attemptId': attempt_id,
        'userId': user_id,
        'username': username,
        'courseId': course_id,
        'level': level,
        'mode': mode,
        'questionIds': picked_ids,
        'optionOrders': sel_meta['optionOrders'],
        'seenPoolCountBefore': sel_meta['seenPoolCount'],
        'unseenSelectedCount': sel_meta['unseenSelectedCount'],
        'reusedOldestCount': sel_meta['reusedOldestCount'],
        'questionCount': q_count,
        'timeLimitSeconds': time_limit_sec,
        'status': 'in_progress',
        'startedAt': now_iso,
        'completedAt': None,
        'eventsCount': 0,
        'events': [],
    }

    db = get_db()
    if db is not None:
        db.detection_sessions.insert_one(dict(exam_session))
    else:
        get_in_memory_store().setdefault('detection_sessions', {})[attempt_id] = dict(exam_session)

    return jsonify({
        'success': True,
        'attemptId': attempt_id,
        'courseId': course_id,
        'courseTitle': ALL_40_METADATA[course_id].get('title', course_id),
        'level': level,
        'mode': mode,
        'questionCount': q_count,
        'timeLimitSeconds': time_limit_sec,
        'startedAt': now_iso,
        'selectionAudit': {
            'seenPoolCountBefore': sel_meta['seenPoolCount'],
            'unseenSelectedCount': sel_meta['unseenSelectedCount'],
            'reusedOldestCount': sel_meta['reusedOldestCount'],
        },
        'questions': sanitized_questions,
    }), 201


@detection_lab_bp.route('/attempts/<attempt_id>/events', methods=['POST'])
@require_auth
def record_detection_exam_events(attempt_id):
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json(silent=True) or {}
    incoming_events = data.get('events', [])

    db = get_db()
    store = get_in_memory_store()
    sess = None
    if db is not None:
        sess = db.detection_sessions.find_one({'attemptId': attempt_id})
    else:
        sess = (store.get('detection_sessions') or {}).get(attempt_id)

    if not sess:
        return jsonify({'success': False, 'error': 'Detection exam session not found.'}), 404
    if sess.get('username') != username:
        return jsonify({'success': False, 'error': 'Forbidden'}), 403

    clean_events = []
    for ev in incoming_events:
        if not isinstance(ev, dict):
            continue
        t_val = ev.get('t', 0)
        try:
            t_num = max(0, int(t_val))
        except (TypeError, ValueError):
            t_num = 0
        clean_events.append({
            't': t_num,
            'stream': str(ev.get('stream') or 'detection_exam')[:32],
            'action': str(ev.get('action') or 'event')[:64],
            'target': str(ev.get('target') or '')[:80],
            'detail': str(ev.get('detail') or '')[:160],
            'timestamp': datetime.datetime.utcnow().isoformat(),
        })

    if clean_events:
        if db is not None:
            db.detection_sessions.update_one(
                {'attemptId': attempt_id},
                {
                    '$push': {'events': {'$each': clean_events}},
                    '$inc': {'eventsCount': len(clean_events)},
                },
            )
        else:
            sess.setdefault('events', []).extend(clean_events)
            sess['eventsCount'] = int(sess.get('eventsCount') or 0) + len(clean_events)

    return jsonify({'success': True, 'recorded': len(clean_events)})


def _parse_iso_dt(val):
    try:
        return datetime.datetime.fromisoformat(str(val).replace('Z', ''))
    except Exception:
        return None


def _build_question_review(question_ids, q_map, answers_dict, option_orders=None):
    option_orders = option_orders or {}
    correct_count = 0
    review = []
    for qid in question_ids:
        q = q_map.get(qid)
        if not q:
            continue
        user_ans = answers_dict.get(qid)
        correct_ans = q.get('correctAnswer')
        is_correct = (user_ans == correct_ans)
        if is_correct:
            correct_count += 1
        review.append({
            'id': qid,
            'topic': q.get('topic', ''),
            'type': q.get('type', ''),
            'prompt': q.get('prompt', ''),
            'options': option_orders.get(qid) or q.get('options') or [],
            'userAnswer': user_ans if user_ans is not None else '',
            'correctAnswer': correct_ans,
            'isCorrect': is_correct,
            'explanation': q.get('explanation', ''),
        })
    return correct_count, review


@detection_lab_bp.route('/submit', methods=['POST'])
@require_auth
def submit_detection_exam():
    user = get_current_user_from_req()
    username = user.get('username')
    user_id = str(user.get('_id') or username)
    data = request.get_json(silent=True) or {}
    attempt_id = str(data.get('attemptId') or '').strip()
    raw_answers = data.get('answers') if isinstance(data.get('answers'), dict) else {}

    if not attempt_id:
        return jsonify({'success': False, 'error': 'attemptId is required.'}), 400

    db = get_db()
    store = get_in_memory_store()
    if db is not None:
        sess = db.detection_sessions.find_one({'attemptId': attempt_id})
    else:
        sess = (store.get('detection_sessions') or {}).get(attempt_id)

    if not sess:
        return jsonify({'success': False, 'error': 'Detection exam session not found.'}), 404
    if sess.get('username') != username:
        return jsonify({'success': False, 'error': 'Forbidden'}), 403

    question_ids = list(sess.get('questionIds') or [])
    if db is not None:
        q_docs = list(db.detection_questions.find({'id': {'$in': question_ids}}, {'_id': 0}))
    else:
        source = store.get('detection_questions')
        if source is None:
            source = get_detection_questions_bank()
        q_docs = [dict(q) for q in source if q.get('id') in set(question_ids)]
    q_map = {q['id']: q for q in q_docs}

    # Return stored attempt cleanly if already submitted (prevent replay/tampering)
    if sess.get('status') == 'completed':
        existing = (
            db.detection_attempts.find_one({'attemptId': attempt_id}, {'_id': 0})
            if db is not None
            else next((dict(a) for a in store.get('detection_attempts', []) if a.get('attemptId') == attempt_id), None)
        )
        if existing:
            _, review = _build_question_review(
                question_ids, q_map, existing.get('answers') or {}, sess.get('optionOrders')
            )
            return jsonify({'success': True, 'attempt': existing, 'review': review, 'alreadySubmitted': True})

    # Sanitize client answers strictly to valid question IDs; never trust client score/timing
    sanitized_answers = {}
    for qid in question_ids:
        val = raw_answers.get(qid)
        if isinstance(val, str):
            sanitized_answers[qid] = val

    now_dt = datetime.datetime.utcnow()
    now_iso = now_dt.isoformat()
    started_dt = _parse_iso_dt(sess.get('startedAt'))
    time_limit = int(sess.get('timeLimitSeconds') or len(question_ids) * SECONDS_PER_QUESTION)
    if started_dt:
        elapsed_sec = max(1, min(time_limit + 15, int(round((now_dt - started_dt).total_seconds()))))
    else:
        elapsed_sec = time_limit

    correct_count, review = _build_question_review(
        question_ids, q_map, sanitized_answers, sess.get('optionOrders')
    )
    total_count = max(1, len(question_ids))
    score_pct = round((correct_count / total_count) * 100.0, 1)
    passed = score_pct >= PASS_THRESHOLD_PERCENT

    course_id = sess.get('courseId')
    level = sess.get('level')
    mode = sess.get('mode')

    attempt_doc = {
        'attemptId': attempt_id,
        'userId': user_id,
        'username': username,
        'courseId': course_id,
        'courseTitle': ALL_40_METADATA.get(course_id, {}).get('title', course_id),
        'level': level,
        'mode': mode,
        'questionIds': question_ids,
        'answers': sanitized_answers,
        'correctCount': correct_count,
        'totalCount': len(question_ids),
        'score': score_pct,
        'passThreshold': PASS_THRESHOLD_PERCENT,
        'passed': passed,
        'timeSeconds': elapsed_sec,
        'timedOut': bool(data.get('timedOut', False)),
        'completedAt': now_iso,
    }

    if db is not None:
        db.detection_attempts.insert_one(dict(attempt_doc))
        db.detection_sessions.update_one(
            {'attemptId': attempt_id},
            {'$set': {'status': 'completed', 'completedAt': now_iso}},
        )
    else:
        store.setdefault('detection_attempts', []).append(dict(attempt_doc))
        sess['status'] = 'completed'
        sess['completedAt'] = now_iso

    ranking_res = recompute_combo_badges(
        course_id,
        level,
        mode,
        db=db,
        notify=True,
        trigger_username=username,
    )

    return jsonify({
        'success': True,
        'attempt': attempt_doc,
        'review': review,
        'standing': ranking_res.get('standing'),
    }), 201


def _format_attempt_summary_row(doc):
    cid = doc.get('courseId') or ''
    return {
        'attemptId': doc.get('attemptId', ''),
        'courseId': cid,
        'courseTitle': doc.get('courseTitle') or ALL_40_METADATA.get(cid, {}).get('title', cid),
        'level': doc.get('level', ''),
        'mode': doc.get('mode', ''),
        'correctCount': int(doc.get('correctCount') or 0),
        'totalCount': int(doc.get('totalCount') or 0),
        'score': float(doc.get('score') or 0.0),
        'passThreshold': int(doc.get('passThreshold') or PASS_THRESHOLD_PERCENT),
        'passed': bool(doc.get('passed', False)),
        'timeSeconds': int(doc.get('timeSeconds') or 0),
        'timedOut': bool(doc.get('timedOut', False)),
        'completedAt': doc.get('completedAt', ''),
    }


def _compute_attempts_summary(rows):
    total = len(rows)
    if total == 0:
        return {
            'totalAttempts': 0,
            'passedCount': 0,
            'failedCount': 0,
            'passRate': 0.0,
            'avgScore': 0.0,
            'bestScore': 0.0,
            'totalTimeSeconds': 0,
        }
    passed_count = sum(1 for r in rows if r.get('passed'))
    avg_score = round(sum(float(r.get('score') or 0.0) for r in rows) / total, 1)
    best_score = round(max(float(r.get('score') or 0.0) for r in rows), 1)
    total_time = sum(int(r.get('timeSeconds') or 0) for r in rows)
    return {
        'totalAttempts': total,
        'passedCount': passed_count,
        'failedCount': total - passed_count,
        'passRate': round((passed_count / total) * 100.0, 1),
        'avgScore': avg_score,
        'bestScore': best_score,
        'totalTimeSeconds': total_time,
    }


@detection_lab_bp.route('/attempts', methods=['GET'])
@require_auth
def list_user_detection_attempts():
    user = get_current_user_from_req()
    username = user.get('username')

    course_filter = _norm_course_id(request.args.get('course'))
    level_filter = (request.args.get('level') or '').strip().lower()
    mode_filter = (request.args.get('mode') or '').strip().lower()
    passed_raw = (request.args.get('passed') or '').strip().lower()

    try:
        page = max(1, int(request.args.get('page', 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        limit = max(1, min(50, int(request.args.get('limit', 20))))
    except (TypeError, ValueError):
        limit = 20

    base_query = {'username': username}
    filtered_query = dict(base_query)
    if course_filter and course_filter != 'all':
        filtered_query['courseId'] = course_filter
    if level_filter in VALID_LEVELS:
        filtered_query['level'] = level_filter
    if mode_filter in VALID_MODES:
        filtered_query['mode'] = mode_filter
    if passed_raw in ('true', 'false', 'passed', 'failed'):
        filtered_query['passed'] = passed_raw in ('true', 'passed')

    db = get_db()
    if db is not None:
        total_all = db.detection_attempts.count_documents(base_query)
        total_filtered = db.detection_attempts.count_documents(filtered_query)

        agg_cursor = list(
            db.detection_attempts.aggregate([
                {'$match': filtered_query},
                {
                    '$group': {
                        '_id': None,
                        'total': {'$sum': 1},
                        'passedCount': {'$sum': {'$cond': ['$passed', 1, 0]}},
                        'avgScore': {'$avg': '$score'},
                        'bestScore': {'$max': '$score'},
                        'totalTimeSeconds': {'$sum': '$timeSeconds'},
                    }
                },
            ])
        )
        if agg_cursor:
            st = agg_cursor[0]
            t = int(st.get('total') or 0)
            p_cnt = int(st.get('passedCount') or 0)
            summary = {
                'totalAttempts': t,
                'passedCount': p_cnt,
                'failedCount': max(0, t - p_cnt),
                'passRate': round((p_cnt / t) * 100.0, 1) if t else 0.0,
                'avgScore': round(float(st.get('avgScore') or 0.0), 1),
                'bestScore': round(float(st.get('bestScore') or 0.0), 1),
                'totalTimeSeconds': int(st.get('totalTimeSeconds') or 0),
            }
        else:
            summary = _compute_attempts_summary([])

        distinct_courses = db.detection_attempts.distinct('courseId', base_query)
        rows = list(
            db.detection_attempts.find(
                filtered_query,
                {'_id': 0, 'answers': 0, 'questionIds': 0},
            )
            .sort('completedAt', -1)
            .skip((page - 1) * limit)
            .limit(limit)
        )
    else:
        store = get_in_memory_store()
        all_user_rows = [
            a for a in store.get('detection_attempts', [])
            if a.get('username') == username
        ]
        all_user_rows.sort(key=lambda x: x.get('completedAt') or '', reverse=True)
        total_all = len(all_user_rows)
        distinct_courses = sorted({a.get('courseId') for a in all_user_rows if a.get('courseId')})

        matched = []
        for a in all_user_rows:
            if 'courseId' in filtered_query and a.get('courseId') != filtered_query['courseId']:
                continue
            if 'level' in filtered_query and a.get('level') != filtered_query['level']:
                continue
            if 'mode' in filtered_query and a.get('mode') != filtered_query['mode']:
                continue
            if 'passed' in filtered_query and bool(a.get('passed')) != filtered_query['passed']:
                continue
            matched.append(a)

        total_filtered = len(matched)
        summary = _compute_attempts_summary(matched)
        start_idx = (page - 1) * limit
        rows = matched[start_idx:start_idx + limit]

    course_options = sorted(
        [
            {
                'id': cid,
                'title': ALL_40_METADATA.get(cid, {}).get('title', cid),
            }
            for cid in distinct_courses if cid
        ],
        key=lambda c: c['title'].lower(),
    )
    pages = max(1, (total_filtered + limit - 1) // limit)
    return jsonify({
        'success': True,
        'attempts': [_format_attempt_summary_row(r) for r in rows],
        'total': total_filtered,
        'totalAllAttempts': total_all,
        'page': min(page, pages),
        'pages': pages,
        'limit': limit,
        'summary': summary,
        'courseOptions': course_options,
    })


@detection_lab_bp.route('/attempts/<attempt_id>', methods=['GET'])
@require_auth
def get_detection_attempt_detail(attempt_id):
    user = get_current_user_from_req()
    username = user.get('username')
    aid = str(attempt_id or '').strip()

    db = get_db()
    store = get_in_memory_store()
    if db is not None:
        attempt = db.detection_attempts.find_one({'attemptId': aid}, {'_id': 0})
        sess = db.detection_sessions.find_one({'attemptId': aid}, {'_id': 0, 'optionOrders': 1})
    else:
        attempt = next(
            (dict(a) for a in store.get('detection_attempts', []) if a.get('attemptId') == aid),
            None,
        )
        sess = (store.get('detection_sessions') or {}).get(aid)

    if not attempt:
        return jsonify({'success': False, 'error': 'Attempt not found.'}), 404
    if attempt.get('username') != username:
        return jsonify({'success': False, 'error': 'Forbidden'}), 403

    question_ids = list(attempt.get('questionIds') or [])
    if db is not None:
        q_docs = list(db.detection_questions.find({'id': {'$in': question_ids}}, {'_id': 0}))
    else:
        source = store.get('detection_questions')
        if source is None:
            source = get_detection_questions_bank()
        q_docs = [dict(q) for q in source if q.get('id') in set(question_ids)]
    q_map = {q['id']: q for q in q_docs}

    _, review = _build_question_review(
        question_ids,
        q_map,
        attempt.get('answers') or {},
        (sess or {}).get('optionOrders'),
    )
    return jsonify({
        'success': True,
        'attempt': _format_attempt_summary_row(attempt),
        'review': review,
    })


@detection_lab_bp.route('/leaderboard', methods=['GET'])
@require_auth
def detection_combo_leaderboard():
    user = get_current_user_from_req()
    username = user.get('username')
    course_id = _norm_course_id(request.args.get('course'))
    level = (request.args.get('level') or '').strip().lower()
    mode = (request.args.get('mode') or '').strip().lower()

    if not course_id or course_id not in ALL_40_METADATA:
        return jsonify({'success': False, 'error': 'Invalid course parameter.'}), 400
    if level not in VALID_LEVELS:
        return jsonify({'success': False, 'error': 'Invalid level parameter.'}), 400
    if mode not in VALID_MODES:
        return jsonify({'success': False, 'error': 'Invalid mode parameter.'}), 400

    try:
        limit = max(1, min(50, int(request.args.get('limit', 50))))
    except (TypeError, ValueError):
        limit = 50

    board = get_combo_leaderboard(course_id, level, mode, username=username, limit=limit)
    return jsonify({
        'success': True,
        'courseId': course_id,
        'courseTitle': ALL_40_METADATA[course_id].get('title', course_id),
        'level': level,
        'mode': mode,
        **board,
    })


@detection_lab_bp.route('/badges/me', methods=['GET'])
@require_auth
def detection_my_badges():
    user = get_current_user_from_req()
    username = user.get('username')
    badges = get_user_badges(username)
    return jsonify({
        'success': True,
        'badges': badges,
    })
