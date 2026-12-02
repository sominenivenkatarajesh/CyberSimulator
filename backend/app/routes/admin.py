import csv
import datetime
import io
import json
import re
from bson import ObjectId
from flask import Blueprint, Response, jsonify, request
from database.connection import get_db, get_in_memory_store
from database.models.user import sanitize_user
from app.middleware.auth import require_admin, get_current_user_from_req
from app.services.mailer import send_email
from database.seed.courses import DATA_PATH as COURSES_DATA_PATH
from database.seed.cyber_courses_catalog import ALL_40_METADATA

admin_bp = Blueprint('admin', __name__)

SIMULATOR_META = [
    {'id': 'phishing', 'title': 'Phishing Attack Simulator'},
    {'id': 'ransomware', 'title': 'Ransomware Attack Simulator'},
    {'id': 'ransomware-academy', 'title': 'Ransomware Academy'},
    {'id': 'password-cracking', 'title': 'Password Cracking Simulator'},
    {'id': 'mitm', 'title': 'Man-in-the-Middle (MITM) Simulator'},
    {'id': 'trojan', 'title': 'Trojan Horse Simulator'},
    {'id': 'sqli', 'title': 'SQL Injection Simulator'},
    {'id': 'worm', 'title': 'SMB Lateral Spread & Network Worm'},
    {'id': 'botnet', 'title': 'Botnet Swarm Command & Control'},
    {'id': 'incident-response', 'title': 'Enterprise Incident Command'},
]


def _serialize_doc(doc):
    if not doc:
        return None
    out = dict(doc)
    if '_id' in out:
        out['id'] = str(out['_id'])
        out['_id'] = str(out['_id'])
    return out


def _load_courses_list(db):
    courses_list = []
    if db is not None:
        courses_list = list(db.courses.find({}))
    if not courses_list and COURSES_DATA_PATH.exists():
        with open(COURSES_DATA_PATH, 'r', encoding='utf-8') as f:
            courses_list = json.load(f)
    return courses_list


def _get_in_memory_sessions(store):
    raw_sessions = store.get('sessions', {})
    return list(raw_sessions.values()) if isinstance(raw_sessions, dict) else list(raw_sessions)


def _log_admin_action(admin_user, action, target_type, target_id, reason='', extra=None):
    entry = {
        'adminId': str(admin_user.get('_id', admin_user.get('username', ''))),
        'adminUsername': admin_user.get('username', 'admin'),
        'action': action,
        'targetType': target_type,
        'targetId': str(target_id),
        'reason': (reason or '').strip(),
        'timestamp': datetime.datetime.utcnow().isoformat(),
    }
    if extra:
        entry['details'] = extra
    db = get_db()
    if db is not None:
        try:
            db.admin_audit_log.insert_one(dict(entry))
            return entry
        except Exception as e:
            print(f"[ADMIN AUDIT ERROR] {e}")
    store = get_in_memory_store()
    store.setdefault('admin_audit_log', []).insert(0, entry)
    return entry


def _paginate(items, default_limit=15):
    try:
        page = max(1, int(request.args.get('page', 1)))
    except ValueError:
        page = 1
    try:
        limit = min(100, max(1, int(request.args.get('limit', default_limit))))
    except ValueError:
        limit = default_limit
    total = len(items)
    total_pages = max(1, (total + limit - 1) // limit)
    page = min(page, total_pages)
    start = (page - 1) * limit
    return items[start:start + limit], total, page, total_pages


@admin_bp.route('/ping', methods=['GET'])
@require_admin
def admin_ping():
    user = get_current_user_from_req()
    return jsonify({
        'success': True,
        'message': 'Admin access verified.',
        'username': user.get('username'),
        'role': user.get('role')
    })


# ============================================================
# STAGE 2: OVERVIEW
# ============================================================
@admin_bp.route('/overview', methods=['GET'])
@require_admin
def admin_overview():
    now = datetime.datetime.utcnow()
    today_prefix = now.strftime('%Y-%m-%d')
    week_ago_iso = (now - datetime.timedelta(days=7)).isoformat()
    day_ago_iso = (now - datetime.timedelta(hours=24)).isoformat()

    db = get_db()
    if db is not None:
        users = list(db.users.find({}, {'password': 0}))
        sessions = list(db.sessions.find({}))
        messages = list(db.contact_messages.find({}))
        progress_docs = list(db.progress.find({}))
        exercise_subs = list(db.exercise_submissions.find({}))
        ratings = list(db.ratings.find({'hidden': {'$ne': True}}))
        courses_list = _load_courses_list(db)
    else:
        store = get_in_memory_store()
        users = store.get('users', [])
        sessions = _get_in_memory_sessions(store)
        messages = store.get('contact_messages', [])
        progress_docs = store.get('progress', [])
        exercise_subs = store.get('exercise_submissions', [])
        ratings = [r for r in store.get('ratings', []) if not r.get('hidden')]
        courses_list = _load_courses_list(None)

    week_ago_date = (now - datetime.timedelta(days=7)).strftime('%Y-%m-%d')
    total_users = len(users)
    new_signups_today = sum(1 for u in users if str(u.get('createdAt') or '').startswith(today_prefix))
    new_signups_week = sum(1 for u in users if str(u.get('createdAt') or '') >= week_ago_iso)
    active_users = sum(
        1 for u in users
        if not u.get('disabled') and (
            str(u.get('lastLoginDate') or '') >= week_ago_date
            or str(u.get('updatedAt') or '') >= week_ago_iso
        )
    )
    non_active_users = max(0, total_users - active_users)
    suspended_users = sum(1 for u in users if u.get('disabled'))

    sessions_today = sum(1 for s in sessions if str(s.get('endedAt') or '').startswith(today_prefix))
    sessions_week = sum(1 for s in sessions if str(s.get('endedAt') or '') >= week_ago_iso)

    feedback_msgs = [m for m in messages if (m.get('type') or 'contact').lower() == 'feedback']
    contact_msgs = [m for m in messages if (m.get('type') or 'contact').lower() != 'feedback']
    pending_feedback_only = sum(1 for m in feedback_msgs if (m.get('status') or 'new') == 'new')
    pending_contact_only = sum(1 for m in contact_msgs if (m.get('status') or 'new') == 'new')
    pending_feedback = pending_feedback_only + pending_contact_only

    # Simulations used vs not used + lowest-rated simulator
    used_sim_ids = {s.get('simulatorId') for s in sessions if s.get('simulatorId')}
    sims_used = [s['title'] for s in SIMULATOR_META if s['id'] in used_sim_ids]
    sims_not_used = [s['title'] for s in SIMULATOR_META if s['id'] not in used_sim_ids]

    sim_rating_buckets = {}
    for r in ratings:
        if r.get('targetType') == 'simulator':
            sim_rating_buckets.setdefault(r.get('targetId'), []).append(r.get('stars', 0))
    lowest_rated_sim = None
    sim_title_map = {s['id']: s['title'] for s in SIMULATOR_META}
    if sim_rating_buckets:
        scored_sims = [
            {
                'id': sid,
                'title': sim_title_map.get(sid, sid),
                'ratingAvg': round(sum(vals) / len(vals), 2),
                'ratingCount': len(vals),
            }
            for sid, vals in sim_rating_buckets.items() if vals
        ]
        if scored_sims:
            scored_sims.sort(key=lambda x: (x['ratingAvg'], -x['ratingCount']))
            lowest_rated_sim = scored_sims[0]

    # Courses used vs not used
    used_course_ids = {p.get('courseId') for p in progress_docs if p.get('courseId')}
    courses_used = []
    courses_not_used = []
    for c in courses_list:
        cid = c.get('slug') or c.get('id')
        ctitle = c.get('title') or cid
        if cid in used_course_ids:
            courses_used.append(ctitle)
        else:
            courses_not_used.append(ctitle)

    # Last 24 Hours merged activity feed
    feed = []
    for u in users:
        ts = str(u.get('createdAt') or '')
        if ts >= day_ago_iso:
            feed.append({
                'type': 'signup',
                'title': f"New user @{u.get('username')}",
                'subtitle': u.get('email', ''),
                'timestamp': ts,
            })
    for s in sessions:
        ts = str(s.get('endedAt') or '')
        if ts >= day_ago_iso:
            feed.append({
                'type': 'session',
                'title': f"@{s.get('username')} completed {s.get('simulatorId')}",
                'subtitle': f"Score: {s.get('score', 0)}",
                'timestamp': ts,
            })
    for m in messages:
        ts = str(m.get('createdAt') or '')
        if ts >= day_ago_iso:
            feed.append({
                'type': 'feedback',
                'title': f"{(m.get('type') or 'contact').title()}: {m.get('subject') or 'Message'}",
                'subtitle': f"From {m.get('name', 'Visitor')} ({m.get('email', '')})",
                'timestamp': ts,
            })
    feed.sort(key=lambda x: x.get('timestamp', ''), reverse=True)

    # Learning Insights: Drop-off rate per chapter
    chapter_meta = {}
    for c in courses_list:
        c_title = c.get('title') or c.get('slug') or 'Course'
        for ch in c.get('chapters', []):
            cid = ch.get('id') or ch.get('slug')
            if cid:
                chapter_meta[cid] = {'title': ch.get('title') or cid, 'courseTitle': c_title}

    chapter_stats = {}
    for p in progress_docs:
        completed_list = set(p.get('completedChapters') or [])
        active_ch = p.get('chapterId')
        touched = set(completed_list)
        if active_ch:
            touched.add(active_ch)
        for ch_id in touched:
            bucket = chapter_stats.setdefault(ch_id, {'started': 0, 'completed': 0})
            bucket['started'] += 1
            if ch_id in completed_list:
                bucket['completed'] += 1

    dropoffs = []
    for ch_id, counts in chapter_stats.items():
        started = counts['started']
        completed = counts['completed']
        rate = round(((started - completed) / started) * 100, 1) if started > 0 else 0.0
        meta = chapter_meta.get(ch_id, {'title': ch_id, 'courseTitle': ''})
        dropoffs.append({
            'chapterId': ch_id,
            'chapterTitle': meta['title'],
            'courseTitle': meta['courseTitle'],
            'started': started,
            'completed': completed,
            'dropOffRate': rate,
        })
    dropoffs.sort(key=lambda x: (-x['dropOffRate'], -x['started']))

    # Most missed quiz question
    q_buckets = {}
    for sub in exercise_subs:
        qid = f"{sub.get('chapterId')}::{sub.get('questionId')}"
        b = q_buckets.setdefault(qid, {
            'questionId': sub.get('questionId'),
            'chapterId': sub.get('chapterId'),
            'questionText': sub.get('questionText') or str(sub.get('questionId')),
            'total': 0,
            'correct': 0,
        })
        b['total'] += 1
        if sub.get('isCorrect'):
            b['correct'] += 1

    most_missed = None
    if q_buckets:
        candidates = []
        for b in q_buckets.values():
            rate = round((b['correct'] / b['total']) * 100, 1) if b['total'] > 0 else 0.0
            candidates.append({
                'questionId': b['questionId'],
                'chapterId': b['chapterId'],
                'questionText': b['questionText'],
                'totalAttempts': b['total'],
                'correctRate': rate,
            })
        candidates.sort(key=lambda x: (x['correctRate'], -x['totalAttempts']))
        most_missed = candidates[0]

    return jsonify({
        'success': True,
        'stats': {
            'totalUsers': total_users,
            'activeUsers': active_users,
            'nonActiveUsers': non_active_users,
            'suspendedUsers': suspended_users,
            'newSignupsToday': new_signups_today,
            'newSignupsWeek': new_signups_week,
            'simulationsCompletedToday': sessions_today,
            'simulationsCompletedWeek': sessions_week,
            'pendingFeedbackCount': pending_feedback,
            'pendingFeedbackOnlyCount': pending_feedback_only,
            'totalFeedbackOnlyCount': len(feedback_msgs),
            'pendingContactOnlyCount': pending_contact_only,
            'totalContactOnlyCount': len(contact_msgs),
            'simulationsUsedCount': len(sims_used),
            'simulationsNotUsedCount': len(sims_not_used),
            'simulationsUsedList': sims_used,
            'simulationsNotUsedList': sims_not_used,
            'lowestRatedSimulator': lowest_rated_sim,
            'coursesUsedCount': len(courses_used),
            'coursesNotUsedCount': len(courses_not_used),
            'coursesUsedList': courses_used,
            'coursesNotUsedList': courses_not_used,
        },
        'activityFeed': feed[:30],
        'learningInsights': {
            'chapterDropoffs': dropoffs[:10],
            'mostMissedQuestion': most_missed,
        }
    })


@admin_bp.route('/stats', methods=['GET'])
@require_admin
def admin_stats():
    resp = admin_overview()
    data = resp.get_json()
    return jsonify({'success': True, 'stats': data['stats']})


# ============================================================
# STAGE 3: USER MANAGEMENT
# ============================================================
def _build_filtered_users(db):
    q = (request.args.get('q') or '').strip().lower()
    role_filter = (request.args.get('role') or 'all').strip().lower()
    status_filter = (request.args.get('status') or 'all').strip().lower()

    if db is not None:
        raw_users = list(db.users.find({}).sort('createdAt', -1))
    else:
        raw_users = list(get_in_memory_store().get('users', []))

    results = []
    for u in raw_users:
        safe = sanitize_user(u)
        raw_role = (safe.get('role') or 'learner').lower()
        u_role = 'admin' if raw_role == 'admin' else 'learner'
        safe['role'] = u_role
        is_disabled = bool(safe.get('disabled', False))

        if role_filter != 'all' and u_role != role_filter:
            continue
        if status_filter == 'active' and is_disabled:
            continue
        if status_filter == 'suspended' and not is_disabled:
            continue
        if status_filter == 'disabled' and not is_disabled:
            continue
        if q:
            hay = f"{safe.get('username', '')} {safe.get('email', '')} {safe.get('fullname', '')}".lower()
            if q not in hay:
                continue

        safe['status'] = 'suspended' if is_disabled else 'active'
        safe['lastActive'] = safe.get('updatedAt') or safe.get('lastLoginDate') or safe.get('createdAt') or ''
        results.append(safe)
    return results


@admin_bp.route('/users', methods=['GET'])
@require_admin
def admin_list_users():
    db = get_db()
    filtered = _build_filtered_users(db)
    page_items, total, page, total_pages = _paginate(filtered, default_limit=15)
    return jsonify({
        'success': True,
        'users': page_items,
        'total': total,
        'page': page,
        'totalPages': total_pages,
    })


@admin_bp.route('/users/export', methods=['GET'])
@require_admin
def admin_export_users_csv():
    db = get_db()
    filtered = _build_filtered_users(db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(['Name', 'Email', 'Join Date', 'Role', 'Simulations Completed', 'Last Active', 'Status'])
    for u in filtered:
        writer.writerow([
            u.get('fullname') or u.get('username') or '',
            u.get('email') or '',
            (u.get('createdAt') or '')[:10],
            u.get('role') or 'learner',
            u.get('simulationsCompleted', 0),
            (u.get('lastActive') or '')[:19].replace('T', ' '),
            u.get('status') or 'active',
        ])
    return Response(
        buf.getvalue(),
        mimetype='text/csv; charset=utf-8',
        headers={'Content-Disposition': 'attachment; filename="users-export.csv"'}
    )


@admin_bp.route('/users/<username>', methods=['GET'])
@require_admin
def admin_user_detail(username):
    db = get_db()
    if db is not None:
        user = db.users.find_one({'username': {'$regex': f'^{re.escape(username)}$', '$options': 'i'}})
        if not user:
            return jsonify({'success': False, 'error': 'User not found.'}), 404
        uname = user.get('username')
        progress = [_serialize_doc(p) for p in db.progress.find({'username': uname})]
        sessions = [_serialize_doc(s) for s in db.sessions.find({'username': uname}).sort('startedAt', -1).limit(30)]
        ratings = [_serialize_doc(r) for r in db.ratings.find({'username': uname}).sort('updatedAt', -1)]
    else:
        store = get_in_memory_store()
        user = next((u for u in store.get('users', []) if u.get('username', '').lower() == username.lower()), None)
        if not user:
            return jsonify({'success': False, 'error': 'User not found.'}), 404
        uname = user.get('username')
        progress = [_serialize_doc(p) for p in store.get('progress', []) if p.get('username') == uname]
        sessions = [_serialize_doc(s) for s in _get_in_memory_sessions(store) if s.get('username') == uname]
        ratings = [_serialize_doc(r) for r in store.get('ratings', []) if r.get('username') == uname]

    return jsonify({
        'success': True,
        'user': sanitize_user(user),
        'progress': progress,
        'sessions': sessions,
        'ratings': ratings,
    })


@admin_bp.route('/users/<username>/role', methods=['PATCH'])
@require_admin
def admin_update_user_role(username):
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    new_role = (data.get('role') or '').strip().lower()
    reason = (data.get('reason') or '').strip()

    if new_role not in ('learner', 'admin'):
        return jsonify({'success': False, 'error': 'Role must be "learner" or "admin".'}), 400

    if username.lower() == (admin_user.get('username') or '').lower() and new_role != 'admin':
        return jsonify({'success': False, 'error': 'You cannot demote your own admin account.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    target = None
    if db is not None:
        target = db.users.find_one({'username': {'$regex': f'^{re.escape(username)}$', '$options': 'i'}})
        if not target:
            return jsonify({'success': False, 'error': 'User not found.'}), 404
        db.users.update_one({'_id': target['_id']}, {'$set': {'role': new_role, 'updatedAt': now_iso}})
        target['role'] = new_role
    else:
        for u in get_in_memory_store().get('users', []):
            if u.get('username', '').lower() == username.lower():
                u['role'] = new_role
                u['updatedAt'] = now_iso
                target = u
                break
        if not target:
            return jsonify({'success': False, 'error': 'User not found.'}), 404

    _log_admin_action(
        admin_user,
        action=f'user_role_set_{new_role}',
        target_type='user',
        target_id=target.get('username'),
        reason=reason or f'Role changed to {new_role}'
    )
    return jsonify({'success': True, 'user': sanitize_user(target)})


@admin_bp.route('/users/<username>/status', methods=['PATCH'])
@require_admin
def admin_update_user_status(username):
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    if 'disabled' not in data:
        return jsonify({'success': False, 'error': '"disabled" boolean is required.'}), 400

    disabled = bool(data.get('disabled'))
    reason = (data.get('reason') or '').strip()

    if disabled and not reason:
        return jsonify({'success': False, 'error': 'A reason is required to suspend a user.'}), 400

    if username.lower() == (admin_user.get('username') or '').lower() and disabled:
        return jsonify({'success': False, 'error': 'You cannot suspend your own account.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    target = None
    if db is not None:
        target = db.users.find_one({'username': {'$regex': f'^{re.escape(username)}$', '$options': 'i'}})
        if not target:
            return jsonify({'success': False, 'error': 'User not found.'}), 404
        update_op = {'$set': {'disabled': disabled, 'updatedAt': now_iso}}
        if disabled:
            update_op['$inc'] = {'tokenVersion': 1}
        db.users.update_one({'_id': target['_id']}, update_op)
        target['disabled'] = disabled
    else:
        for u in get_in_memory_store().get('users', []):
            if u.get('username', '').lower() == username.lower():
                u['disabled'] = disabled
                u['updatedAt'] = now_iso
                if disabled:
                    u['tokenVersion'] = u.get('tokenVersion', 0) + 1
                target = u
                break
        if not target:
            return jsonify({'success': False, 'error': 'User not found.'}), 404

    _log_admin_action(
        admin_user,
        action='user_suspend' if disabled else 'user_reactivate',
        target_type='user',
        target_id=target.get('username'),
        reason=reason or 'Account reactivated'
    )
    return jsonify({'success': True, 'user': sanitize_user(target)})


# ============================================================
# STAGE 4: FEEDBACK & CONTACT INBOX
# ============================================================
def _build_filtered_feedback(db):
    status_filter = (request.args.get('status') or 'all').strip().lower()
    type_filter = (request.args.get('type') or 'all').strip().lower()

    if db is not None:
        docs = [_serialize_doc(d) for d in db.contact_messages.find({}).sort('createdAt', -1)]
    else:
        docs = [_serialize_doc(d) for d in get_in_memory_store().get('contact_messages', [])]
        docs.sort(key=lambda x: x.get('createdAt', ''), reverse=True)

    filtered = []
    for d in docs:
        if status_filter != 'all' and (d.get('status') or 'new').lower() != status_filter:
            continue
        msg_type = (d.get('type') or 'contact').lower()
        if type_filter != 'all' and msg_type != type_filter:
            continue
        filtered.append(d)
    return filtered


@admin_bp.route('/feedback', methods=['GET'])
@require_admin
def admin_list_feedback():
    db = get_db()
    filtered = _build_filtered_feedback(db)
    page_items, total, page, total_pages = _paginate(filtered, default_limit=15)
    return jsonify({
        'success': True,
        'messages': page_items,
        'total': total,
        'page': page,
        'totalPages': total_pages,
    })


@admin_bp.route('/feedback/export', methods=['GET'])
@require_admin
def admin_export_feedback_csv():
    db = get_db()
    filtered = _build_filtered_feedback(db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(['Type', 'Name', 'Email', 'Subject', 'Message', 'Status', 'Date', 'Reply'])
    for m in filtered:
        writer.writerow([
            m.get('type') or 'contact',
            m.get('name') or '',
            m.get('email') or '',
            m.get('subject') or '',
            m.get('message') or '',
            m.get('status') or 'new',
            (m.get('createdAt') or '')[:19].replace('T', ' '),
            m.get('adminReply') or '',
        ])
    return Response(
        buf.getvalue(),
        mimetype='text/csv; charset=utf-8',
        headers={'Content-Disposition': 'attachment; filename="feedback-export.csv"'}
    )


@admin_bp.route('/feedback/<msg_id>', methods=['PATCH'])
@require_admin
def admin_update_feedback(msg_id):
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    new_status = (data.get('status') or '').strip().lower()
    reply_text = (data.get('replyText') or '').strip()

    if new_status and new_status not in ('new', 'read', 'resolved'):
        return jsonify({'success': False, 'error': 'Invalid status.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    msg_doc = None
    updates = {'updatedAt': now_iso}

    if db is not None:
        query = {'_id': ObjectId(msg_id)} if ObjectId.is_valid(msg_id) else {'id': msg_id}
        msg_doc = db.contact_messages.find_one(query)
        if not msg_doc:
            return jsonify({'success': False, 'error': 'Message not found.'}), 404
        if new_status:
            updates['status'] = new_status
        if reply_text:
            updates['status'] = new_status or 'resolved'
            updates['adminReply'] = reply_text
            updates['repliedBy'] = admin_user.get('username')
            updates['repliedAt'] = now_iso
            replies = list(msg_doc.get('replies') or [])
            replies.append({'text': reply_text, 'adminUsername': admin_user.get('username'), 'timestamp': now_iso})
            updates['replies'] = replies
        db.contact_messages.update_one({'_id': msg_doc['_id']}, {'$set': updates})
        msg_doc.update(updates)
    else:
        for m in get_in_memory_store().get('contact_messages', []):
            if str(m.get('id') or m.get('_id')) == msg_id:
                if new_status:
                    m['status'] = new_status
                if reply_text:
                    m['status'] = new_status or 'resolved'
                    m['adminReply'] = reply_text
                    m['repliedBy'] = admin_user.get('username')
                    m['repliedAt'] = now_iso
                    m.setdefault('replies', []).append({'text': reply_text, 'adminUsername': admin_user.get('username'), 'timestamp': now_iso})
                m['updatedAt'] = now_iso
                msg_doc = m
                break
        if not msg_doc:
            return jsonify({'success': False, 'error': 'Message not found.'}), 404

    email_sent = False
    if reply_text and msg_doc.get('email'):
        subj = f"Re: {msg_doc.get('subject') or 'CyberSimulator Support'}"
        plain = f"Hello {msg_doc.get('name') or 'Operator'},\n\n{reply_text}\n\n— CyberSimulator Support Team"
        html = f"<p>Hello {msg_doc.get('name') or 'Operator'},</p><p>{reply_text}</p><p>— CyberSimulator Support Team</p>"
        email_sent = send_email(msg_doc['email'], subj, plain, html)

    _log_admin_action(
        admin_user,
        action='feedback_reply' if reply_text else f"feedback_status_{msg_doc.get('status')}",
        target_type='feedback',
        target_id=msg_id,
        reason=reply_text[:120] if reply_text else f"Status set to {msg_doc.get('status')}"
    )
    return jsonify({'success': True, 'message': _serialize_doc(msg_doc), 'emailSent': email_sent})


# ============================================================
# STAGE 5: RATINGS & REVIEWS MODERATION
# ============================================================
@admin_bp.route('/ratings', methods=['GET'])
@require_admin
def admin_list_ratings():
    target_filter = (request.args.get('targetType') or 'all').strip().lower()
    stars_filter = (request.args.get('stars') or 'all').strip()
    q = (request.args.get('q') or '').strip().lower()

    db = get_db()
    if db is not None:
        docs = [_serialize_doc(d) for d in db.ratings.find({}).sort('createdAt', -1)]
    else:
        docs = [_serialize_doc(d) for d in get_in_memory_store().get('ratings', [])]
        docs.sort(key=lambda x: x.get('createdAt', ''), reverse=True)

    # Map target IDs to friendly titles
    courses_list = _load_courses_list(db)
    name_map = {s['id']: s['title'] for s in SIMULATOR_META}
    for c in courses_list:
        cid = c.get('slug') or c.get('id')
        if cid:
            name_map[cid] = c.get('title') or cid
        for ch in c.get('chapters', []):
            chid = ch.get('id') or ch.get('slug')
            if chid:
                name_map[chid] = ch.get('title') or chid

    filtered = []
    for d in docs:
        if target_filter != 'all' and (d.get('targetType') or '').lower() != target_filter:
            continue
        if stars_filter != 'all' and str(d.get('stars')) != stars_filter:
            continue
        if q:
            hay = f"{d.get('comment', '')} {d.get('username', '')} {d.get('targetId', '')}".lower()
            if q not in hay:
                continue
        d['targetName'] = name_map.get(d.get('targetId'), d.get('targetId'))
        filtered.append(d)

    page_items, total, page, total_pages = _paginate(filtered, default_limit=15)
    return jsonify({
        'success': True,
        'ratings': page_items,
        'total': total,
        'page': page,
        'totalPages': total_pages,
    })


@admin_bp.route('/ratings/<rating_id>/moderate', methods=['PATCH'])
@require_admin
def admin_moderate_rating(rating_id):
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    action = (data.get('action') or '').strip().lower()
    reason = (data.get('reason') or '').strip()

    if action not in ('hide', 'unhide', 'delete'):
        return jsonify({'success': False, 'error': 'Action must be hide, unhide, or delete.'}), 400
    if action in ('hide', 'delete') and not reason:
        return jsonify({'success': False, 'error': 'A moderation reason is required.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    target_type = ''
    target_id = ''

    if db is not None:
        query = {'_id': ObjectId(rating_id)} if ObjectId.is_valid(rating_id) else {'id': rating_id}
        existing = db.ratings.find_one(query)
        if not existing:
            return jsonify({'success': False, 'error': 'Rating not found.'}), 404
        target_type = existing.get('targetType')
        target_id = existing.get('targetId')
        if action == 'delete':
            db.ratings.delete_one({'_id': existing['_id']})
        else:
            db.ratings.update_one(
                {'_id': existing['_id']},
                {'$set': {'hidden': (action == 'hide'), 'moderationReason': reason, 'updatedAt': now_iso}}
            )
        remaining = list(db.ratings.find({'targetType': target_type, 'targetId': target_id, 'hidden': {'$ne': True}}))
    else:
        ratings_list = get_in_memory_store().get('ratings', [])
        idx = next((i for i, r in enumerate(ratings_list) if str(r.get('id') or r.get('_id')) == rating_id), None)
        if idx is None:
            return jsonify({'success': False, 'error': 'Rating not found.'}), 404
        target_type = ratings_list[idx].get('targetType')
        target_id = ratings_list[idx].get('targetId')
        if action == 'delete':
            ratings_list.pop(idx)
        else:
            ratings_list[idx]['hidden'] = (action == 'hide')
            ratings_list[idx]['moderationReason'] = reason
            ratings_list[idx]['updatedAt'] = now_iso
        remaining = [r for r in ratings_list if r.get('targetType') == target_type and r.get('targetId') == target_id and not r.get('hidden')]

    cnt = len(remaining)
    avg = round(sum(r.get('stars', 0) for r in remaining) / cnt, 2) if cnt else 0.0

    _log_admin_action(admin_user, action=f'rating_{action}', target_type='rating', target_id=rating_id, reason=reason)
    return jsonify({'success': True, 'action': action, 'ratingId': rating_id, 'ratingAvg': avg, 'ratingCount': cnt})


# ============================================================
# STAGE 6: AUDIT LOG (READ-ONLY)
# ============================================================
@admin_bp.route('/audit-log', methods=['GET'])
@require_admin
def admin_audit_log():
    admin_filter = (request.args.get('admin') or '').strip().lower()
    action_filter = (request.args.get('action') or '').strip().lower()
    date_from = (request.args.get('dateFrom') or '').strip()
    date_to = (request.args.get('dateTo') or '').strip()

    db = get_db()
    if db is not None:
        logs = [_serialize_doc(d) for d in db.admin_audit_log.find({}).sort('timestamp', -1)]
    else:
        logs = [_serialize_doc(d) for d in get_in_memory_store().get('admin_audit_log', [])]

    filtered = []
    for log in logs:
        if admin_filter and admin_filter not in (log.get('adminUsername') or '').lower():
            continue
        if action_filter and action_filter not in (log.get('action') or '').lower():
            continue
        ts_date = (log.get('timestamp') or '')[:10]
        if date_from and ts_date < date_from:
            continue
        if date_to and ts_date > date_to:
            continue
        filtered.append(log)

    page_items, total, page, total_pages = _paginate(filtered, default_limit=20)
    return jsonify({
        'success': True,
        'logs': page_items,
        'total': total,
        'page': page,
        'totalPages': total_pages,
    })


# ============================================================
# STAGE 7: PLATFORM CONTENT SUMMARY (READ-ONLY)
# ============================================================
@admin_bp.route('/content', methods=['GET'])
@require_admin
def admin_content_overview():
    db = get_db()
    if db is not None:
        ratings = list(db.ratings.find({'hidden': {'$ne': True}}))
        sessions = list(db.sessions.find({'endedAt': {'$ne': None}}, {'simulatorId': 1}))
        progress_docs = list(db.progress.find({}, {'courseId': 1, 'completedChapters': 1}))
    else:
        store = get_in_memory_store()
        ratings = [r for r in store.get('ratings', []) if not r.get('hidden')]
        sessions = [s for s in _get_in_memory_sessions(store) if s.get('endedAt')]
        progress_docs = store.get('progress', [])

    def _agg_rating(t_type, t_id):
        matching = [r.get('stars', 0) for r in ratings if r.get('targetType') == t_type and r.get('targetId') == t_id]
        if not matching:
            return 0.0, 0
        return round(sum(matching) / len(matching), 2), len(matching)

    courses_list = _load_courses_list(db)
    items = []

    for c in courses_list:
        cid = c.get('slug') or c.get('id')
        c_title = c.get('title') or cid
        chapters = c.get('chapters', [])
        total_ch = len(chapters)
        completions = sum(
            1 for p in progress_docs
            if p.get('courseId') == cid and len(p.get('completedChapters', [])) >= total_ch and total_ch > 0
        )
        avg, cnt = _agg_rating('course', cid)
        items.append({
            'id': cid,
            'title': c_title,
            'type': 'course',
            'parentTitle': '',
            'completions': completions,
            'ratingAvg': avg,
            'ratingCount': cnt,
        })
        for ch in chapters:
            chid = ch.get('id') or ch.get('slug')
            ch_completions = sum(1 for p in progress_docs if chid in (p.get('completedChapters') or []))
            ch_avg, ch_cnt = _agg_rating('chapter', chid)
            items.append({
                'id': chid,
                'title': ch.get('title') or chid,
                'type': 'chapter',
                'parentTitle': c_title,
                'completions': ch_completions,
                'ratingAvg': ch_avg,
                'ratingCount': ch_cnt,
            })

    for sim in SIMULATOR_META:
        sid = sim['id']
        completions = sum(1 for s in sessions if s.get('simulatorId') == sid)
        avg, cnt = _agg_rating('simulator', sid)
        items.append({
            'id': sid,
            'title': sim['title'],
            'type': 'simulator',
            'parentTitle': 'Cyber Range',
            'completions': completions,
            'ratingAvg': avg,
            'ratingCount': cnt,
        })

    # Default sort: lowest average rating first (items with ratings sorted ascending, unrated at 0.0 also surfaced)
    items.sort(key=lambda x: (x['ratingAvg'], x['completions']))

    return jsonify({'success': True, 'items': items})


@admin_bp.route('/pricing', methods=['GET'])
@require_admin
def admin_get_pricing():
    db = get_db()
    if db is not None:
        docs = [{'courseSlug': d.get('courseSlug'), 'level': d.get('level'), 'priceInr': d.get('priceInr'), 'accessDays': d.get('accessDays', 120)} for d in db.course_levels.find({})]
    else:
        docs = list(get_in_memory_store().get('course_levels', []))
    return jsonify({'success': True, 'pricing': docs})


@admin_bp.route('/pricing', methods=['PATCH'])
@require_admin
def admin_update_pricing():
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    course_slug = (data.get('courseSlug') or 'all').strip()
    level = (data.get('level') or '').strip().lower()
    try:
        price_inr = int(data.get('priceInr'))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Valid integer priceInr is required.'}), 400

    if level not in ('beginner', 'intermediate', 'advanced') or price_inr < 1:
        return jsonify({'success': False, 'error': 'Valid level and positive priceInr are required.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    query = {'level': level} if course_slug == 'all' else {'courseSlug': course_slug, 'level': level}
    if db is not None:
        db.course_levels.update_many(query, {'$set': {'priceInr': price_inr, 'updatedAt': now_iso}})
    else:
        for d in get_in_memory_store().get('course_levels', []):
            if d.get('level') == level and (course_slug == 'all' or d.get('courseSlug') == course_slug):
                d['priceInr'] = price_inr
                d['updatedAt'] = now_iso

    _log_admin_action(
        admin_user,
        action='pricing_update',
        target_type='course_level',
        target_id=f'{course_slug}:{level}',
        reason=f'Set price to INR {price_inr}'
    )
    return jsonify({'success': True, 'courseSlug': course_slug, 'level': level, 'priceInr': price_inr})


@admin_bp.route('/payments', methods=['GET'])
@require_admin
def admin_get_payments():
    status_filter = (request.args.get('status') or '').strip().lower()
    search = (request.args.get('search') or '').strip().lower()
    db = get_db()
    if db is not None:
        docs = [
            {k: v for k, v in d.items() if k != '_id'}
            for d in db.payments.find({}).sort('createdAt', -1)
        ]
    else:
        docs = [dict(d) for d in get_in_memory_store().get('payments', [])]
        docs.sort(key=lambda x: x.get('createdAt') or '', reverse=True)

    total_revenue_inr = sum(
        int(d.get('amountPaise', 0)) // 100
        for d in docs
        if d.get('status') == 'paid'
    )
    summary = {
        'totalTransactions': len(docs),
        'paidCount': sum(1 for d in docs if d.get('status') == 'paid'),
        'failedCount': sum(1 for d in docs if d.get('status') == 'failed'),
        'createdCount': sum(1 for d in docs if d.get('status') == 'created'),
        'totalRevenueInr': total_revenue_inr,
    }

    filtered = []
    for d in docs:
        if status_filter and (d.get('status') or '').lower() != status_filter:
            continue
        if search:
            haystack = ' '.join([
                str(d.get('username') or ''),
                str(d.get('orderId') or ''),
                str(d.get('razorpayPaymentId') or ''),
                str(d.get('courseSlug') or ''),
                str(d.get('level') or ''),
            ]).lower()
            if search not in haystack:
                continue
        filtered.append(d)

    return jsonify({'success': True, 'payments': filtered, 'summary': summary})


def _valid_poster_image(val):
    if not val:
        return ''
    s = str(val).strip()
    if len(s) > 600000:
        return None
    if s.startswith(('https://', 'http://')):
        return s
    if s.startswith(('data:image/png;base64,', 'data:image/jpeg;base64,', 'data:image/jpg;base64,', 'data:image/webp;base64,', 'data:image/gif;base64,')):
        return s
    return None


@admin_bp.route('/promotions', methods=['GET'])
@require_admin
def admin_get_promotions():
    db = get_db()
    if db is not None:
        docs = [_serialize_doc(d) for d in db.course_promotions.find({}).sort('createdAt', -1)]
    else:
        docs = [dict(d) for d in get_in_memory_store().get('course_promotions', [])]
        docs.sort(key=lambda x: x.get('createdAt') or '', reverse=True)

    for d in docs:
        slug = d.get('courseSlug') or 'all'
        d['courseTitle'] = 'All 40 Courses' if slug == 'all' else ALL_40_METADATA.get(slug, {}).get('title', slug)

    courses_options = [{'slug': s, 'title': m.get('title', s)} for s, m in sorted(ALL_40_METADATA.items(), key=lambda kv: kv[1].get('title', kv[0]))]
    return jsonify({'success': True, 'promotions': docs, 'courses': courses_options})


@admin_bp.route('/promotions', methods=['POST'])
@require_admin
def admin_create_promotion():
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    title = (data.get('title') or '').strip()
    subtitle = (data.get('subtitle') or '').strip()
    course_slug = (data.get('courseSlug') or 'all').strip()
    if course_slug == 'ransomware-defense':
        course_slug = 'ransomware'
    level = (data.get('level') or 'all').strip().lower()
    theme = (data.get('theme') or 'cyan').strip().lower()
    expires_at = (data.get('expiresAt') or '').strip()
    active = bool(data.get('active', True))

    try:
        discount_pct = int(data.get('discountPercent', 0))
    except (TypeError, ValueError):
        return jsonify({'success': False, 'error': 'Discount percent must be a number between 0 and 90.'}), 400

    if not title or len(title) > 120:
        return jsonify({'success': False, 'error': 'Headline title (1-120 chars) is required.'}), 400
    if len(subtitle) > 240:
        return jsonify({'success': False, 'error': 'Subtitle must be under 240 characters.'}), 400
    if course_slug != 'all' and course_slug not in ALL_40_METADATA:
        return jsonify({'success': False, 'error': 'Invalid course selection.'}), 400
    if level not in ('all', 'beginner', 'intermediate', 'advanced'):
        return jsonify({'success': False, 'error': 'Invalid level selection.'}), 400
    if discount_pct < 0 or discount_pct > 90:
        return jsonify({'success': False, 'error': 'Discount percent must be between 0 and 90.'}), 400
    if theme not in ('cyan', 'crimson', 'emerald', 'purple'):
        theme = 'cyan'

    poster_image = _valid_poster_image(data.get('posterImage'))
    if poster_image is None:
        return jsonify({'success': False, 'error': 'Poster image must be a valid image URL or uploaded PNG/JPG/WebP under 400 KB.'}), 400

    badge_text = (data.get('badgeText') or '').strip()[:32]
    if not badge_text:
        badge_text = f'{discount_pct}% OFF' if discount_pct > 0 else 'FEATURED'

    now_iso = datetime.datetime.utcnow().isoformat()
    doc = {
        'title': title,
        'subtitle': subtitle,
        'badgeText': badge_text,
        'courseSlug': course_slug,
        'level': level,
        'discountPercent': discount_pct,
        'theme': theme,
        'posterImage': poster_image,
        'expiresAt': expires_at,
        'active': active,
        'createdBy': admin_user.get('username', 'admin'),
        'createdAt': now_iso,
        'updatedAt': now_iso,
    }

    db = get_db()
    if db is not None:
        res = db.course_promotions.insert_one(dict(doc))
        doc['id'] = str(res.inserted_id)
    else:
        import secrets
        doc['id'] = f'promo_{secrets.token_hex(6)}'
        get_in_memory_store().setdefault('course_promotions', []).append(doc)

    doc['courseTitle'] = 'All 40 Courses' if course_slug == 'all' else ALL_40_METADATA.get(course_slug, {}).get('title', course_slug)
    _log_admin_action(
        admin_user,
        action='promotion_create',
        target_type='course_promotion',
        target_id=doc['id'],
        reason=f'{title} ({course_slug}:{level}, {discount_pct}% off)'
    )
    return jsonify({'success': True, 'promotion': doc}), 201


@admin_bp.route('/promotions/<promo_id>', methods=['PATCH'])
@require_admin
def admin_update_promotion(promo_id):
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    updates = {'updatedAt': datetime.datetime.utcnow().isoformat()}
    if 'active' in data:
        updates['active'] = bool(data['active'])

    db = get_db()
    if db is not None:
        try:
            oid = ObjectId(promo_id)
        except Exception:
            return jsonify({'success': False, 'error': 'Invalid promotion ID.'}), 400
        res = db.course_promotions.update_one({'_id': oid}, {'$set': updates})
        if res.matched_count == 0:
            return jsonify({'success': False, 'error': 'Promotion not found.'}), 404
    else:
        promos = get_in_memory_store().get('course_promotions', [])
        rec = next((p for p in promos if p.get('id') == promo_id), None)
        if not rec:
            return jsonify({'success': False, 'error': 'Promotion not found.'}), 404
        rec.update(updates)

    _log_admin_action(admin_user, action='promotion_update', target_type='course_promotion', target_id=promo_id, reason=str(updates))
    return jsonify({'success': True})


@admin_bp.route('/promotions/<promo_id>', methods=['DELETE'])
@require_admin
def admin_delete_promotion(promo_id):
    admin_user = get_current_user_from_req()
    db = get_db()
    if db is not None:
        try:
            oid = ObjectId(promo_id)
        except Exception:
            return jsonify({'success': False, 'error': 'Invalid promotion ID.'}), 400
        res = db.course_promotions.delete_one({'_id': oid})
        if res.deleted_count == 0:
            return jsonify({'success': False, 'error': 'Promotion not found.'}), 404
    else:
        promos = get_in_memory_store().get('course_promotions', [])
        before = len(promos)
        get_in_memory_store()['course_promotions'] = [p for p in promos if p.get('id') != promo_id]
        if len(get_in_memory_store()['course_promotions']) == before:
            return jsonify({'success': False, 'error': 'Promotion not found.'}), 404

    _log_admin_action(admin_user, action='promotion_delete', target_type='course_promotion', target_id=promo_id)
    return jsonify({'success': True})
