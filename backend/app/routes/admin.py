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
from app.services.payment_lifecycle import expire_stale_payments, normalize_payment_status_filter
from app.services.security_audit import log_security_event
from database.seed.courses import DATA_PATH as COURSES_DATA_PATH
from database.seed.cyber_courses_catalog import ALL_40_METADATA, ALL_40_TOPICS
from app.routes.admin_analytics import (
    build_overview_payload,
    build_courses_analytics_payload,
    build_course_detail_analytics,
    build_simulations_analytics_payload,
    build_learning_analytics_payload,
    build_activity_feed_payload,
    _compute_revenue_intelligence,
    resolve_date_window,
    invalidate_analytics_cache,
)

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
            invalidate_analytics_cache()
            return entry
        except Exception as e:
            print(f"[ADMIN AUDIT ERROR] {e}")
    store = get_in_memory_store()
    store.setdefault('admin_audit_log', []).insert(0, entry)
    invalidate_analytics_cache()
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
    db = get_db()
    range_key = request.args.get('range', '30d')
    start_str = request.args.get('start', '')
    end_str = request.args.get('end', '')
    course_filter = request.args.get('course', '')
    user_filter = request.args.get('user', '')
    payload = build_overview_payload(
        db,
        SIMULATOR_META,
        range_key=range_key,
        start_str=start_str,
        end_str=end_str,
        course_filter=course_filter,
        user_filter=user_filter,
    )
    return jsonify(payload)


@admin_bp.route('/stats', methods=['GET'])
@require_admin
def admin_stats():
    db = get_db()
    payload = build_overview_payload(db, SIMULATOR_META)
    return jsonify({'success': True, 'stats': payload['stats']})


@admin_bp.route('/analytics/courses', methods=['GET'])
@require_admin
def admin_analytics_courses():
    db = get_db()
    cat = request.args.get('category', 'ALL')
    return jsonify(build_courses_analytics_payload(db, SIMULATOR_META, category_filter=cat))


@admin_bp.route('/analytics/courses/<slug>', methods=['GET'])
@require_admin
def admin_analytics_course_detail(slug):
    db = get_db()
    res = build_course_detail_analytics(db, SIMULATOR_META, slug)
    if not res:
        return jsonify({'success': False, 'error': 'Course not found.'}), 404
    return jsonify(res)


@admin_bp.route('/analytics/simulations', methods=['GET'])
@require_admin
def admin_analytics_simulations():
    db = get_db()
    try:
        page = max(1, int(request.args.get('page', 1)))
        limit = min(50, max(1, int(request.args.get('limit', 15))))
    except ValueError:
        page, limit = 1, 15
    return jsonify(build_simulations_analytics_payload(
        db,
        SIMULATOR_META,
        range_key=request.args.get('range', '30d'),
        start_str=request.args.get('start', ''),
        end_str=request.args.get('end', ''),
        simulator_filter=request.args.get('simulator', 'all'),
        category_filter=request.args.get('category', 'all'),
        user_filter=request.args.get('user', ''),
        page=page,
        limit=limit,
    ))


@admin_bp.route('/analytics/learning', methods=['GET'])
@require_admin
def admin_analytics_learning():
    db = get_db()
    try:
        page = max(1, int(request.args.get('page', 1)))
        limit = min(50, max(1, int(request.args.get('limit', 15))))
    except ValueError:
        page, limit = 1, 15
    return jsonify(build_learning_analytics_payload(
        db,
        SIMULATOR_META,
        range_key=request.args.get('range', 'all'),
        start_str=request.args.get('start', ''),
        end_str=request.args.get('end', ''),
        course_filter=request.args.get('course', 'all'),
        user_filter=request.args.get('user', ''),
        page=page,
        limit=limit,
    ))


@admin_bp.route('/analytics/revenue', methods=['GET'])
@require_admin
def admin_analytics_revenue():
    db = get_db()
    now = datetime.datetime.utcnow()
    resolved_key, start_dt, end_dt = resolve_date_window(
        request.args.get('range', '30d'),
        request.args.get('start', ''),
        request.args.get('end', ''),
        now=now,
    )
    intel = _compute_revenue_intelligence(
        db,
        start_dt,
        end_dt,
        now,
        course_filter=request.args.get('course', 'all'),
        user_filter=request.args.get('user', ''),
        status_filter=request.args.get('status', 'all'),
    )
    return jsonify({
        'success': True,
        'dateWindow': {
            'range': resolved_key,
            'start': start_dt.strftime('%Y-%m-%d'),
            'end': end_dt.strftime('%Y-%m-%d'),
        },
        **intel,
        'courses': [
            {'slug': s, 'title': m.get('title', s)}
            for s, m in sorted(ALL_40_METADATA.items(), key=lambda kv: kv[1].get('title', kv[0]))
        ],
    })


@admin_bp.route('/activity', methods=['GET'])
@require_admin
def admin_activity_feed():
    db = get_db()
    try:
        page = max(1, int(request.args.get('page', 1)))
        limit = min(100, max(1, int(request.args.get('limit', 25))))
    except ValueError:
        page, limit = 1, 25
    return jsonify(build_activity_feed_payload(
        db,
        SIMULATOR_META,
        event_type=request.args.get('type', 'all'),
        user_filter=request.args.get('user', ''),
        severity_filter=request.args.get('severity', 'all'),
        date_from=request.args.get('dateFrom', ''),
        date_to=request.args.get('dateTo', ''),
        q=request.args.get('q', ''),
        page=page,
        limit=limit,
    ))


# ============================================================
# STAGE 3: USER MANAGEMENT
# ============================================================
def _build_filtered_users(db):
    q = (request.args.get('q') or '').strip().lower()
    role_filter = (request.args.get('role') or 'all').strip().lower()
    status_filter = (request.args.get('status') or 'all').strip().lower()
    date_from = (request.args.get('dateFrom') or '').strip()
    date_to = (request.args.get('dateTo') or '').strip()

    now = datetime.datetime.utcnow()
    week_ago_iso = (now - datetime.timedelta(days=7)).isoformat()
    week_ago_date = (now - datetime.timedelta(days=7)).strftime('%Y-%m-%d')

    if db is not None:
        raw_users = list(db.users.find({}, {'password': 0, 'avatar': 0, 'favoritesMalware': 0, 'favoritesSimulators': 0}).sort('createdAt', -1))
        enrolled_counts = {
            r['_id']: set(r.get('courses') or [])
            for r in db.purchases.aggregate([
                {'$group': {'_id': '$username', 'courses': {'$addToSet': '$courseSlug'}}}
            ])
            if r.get('_id')
        }
        spent_inr = {
            r['_id']: int(r.get('paidPaise') or 0) // 100
            for r in db.payments.aggregate([
                {'$match': {'status': 'paid'}},
                {'$group': {'_id': '$username', 'paidPaise': {'$sum': '$amountPaise'}}}
            ])
            if r.get('_id')
        }
    else:
        store = get_in_memory_store()
        raw_users = list(store.get('users', []))
        enrolled_counts = {}
        for p in store.get('purchases', []):
            un = p.get('username')
            if un:
                enrolled_counts.setdefault(un, set()).add(p.get('courseSlug'))
        spent_inr = {}
        for pay in store.get('payments', []):
            if pay.get('status') == 'paid':
                un = pay.get('username')
                if un:
                    spent_inr[un] = spent_inr.get(un, 0) + (int(pay.get('amountPaise', 0)) // 100)

    results = []
    for u in raw_users:
        safe = sanitize_user(u)
        raw_role = (safe.get('role') or 'learner').lower()
        u_role = 'admin' if raw_role == 'admin' else 'learner'
        safe['role'] = u_role
        is_disabled = bool(safe.get('disabled', False))
        is_recent = (
            str(safe.get('lastLoginDate') or '') >= week_ago_date
            or str(safe.get('updatedAt') or '') >= week_ago_iso
            or str(safe.get('createdAt') or '') >= week_ago_iso
        )
        computed_status = 'suspended' if is_disabled else ('active' if is_recent else 'inactive')

        if role_filter != 'all' and u_role != role_filter:
            continue
        if status_filter == 'active' and computed_status != 'active':
            continue
        if status_filter == 'inactive' and computed_status != 'inactive':
            continue
        if status_filter in ('suspended', 'disabled') and not is_disabled:
            continue

        join_date = str(safe.get('createdAt') or '')[:10]
        if date_from and join_date < date_from:
            continue
        if date_to and join_date > date_to:
            continue

        if q:
            hay = f"{safe.get('username', '')} {safe.get('email', '')} {safe.get('fullname', '')}".lower()
            if q not in hay:
                continue

        uname = safe.get('username', '')
        safe['status'] = computed_status
        safe['lastActive'] = safe.get('updatedAt') or safe.get('lastLoginDate') or safe.get('createdAt') or ''
        safe['enrolledCoursesCount'] = len(enrolled_counts.get(uname, set()))
        safe['totalSpentInr'] = spent_inr.get(uname, 0)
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
    expire_stale_payments(db)
    if db is not None:
        user = db.users.find_one({'username': {'$regex': f'^{re.escape(username)}$', '$options': 'i'}})
        if not user:
            return jsonify({'success': False, 'error': 'User not found.'}), 404
        uname = user.get('username')
        progress = [_serialize_doc(p) for p in db.progress.find({'username': uname})]
        academy_prog = [_serialize_doc(p) for p in db.academy_progress.find({'username': uname})]
        purchases = [_serialize_doc(p) for p in db.purchases.find({'username': uname})]
        payments = [_serialize_doc(p) for p in db.payments.find({'username': uname}).sort('createdAt', -1)]
        sessions = [_serialize_doc(s) for s in db.sessions.find({'username': uname}).sort('startedAt', -1).limit(30)]
        ratings = [_serialize_doc(r) for r in db.ratings.find({'username': uname}).sort('updatedAt', -1)]
    else:
        store = get_in_memory_store()
        user = next((u for u in store.get('users', []) if u.get('username', '').lower() == username.lower()), None)
        if not user:
            return jsonify({'success': False, 'error': 'User not found.'}), 404
        uname = user.get('username')
        progress = [_serialize_doc(p) for p in store.get('progress', []) if p.get('username') == uname]
        raw_ap = store.get('academy_progress', {})
        ap_list = list(raw_ap.values()) if isinstance(raw_ap, dict) else list(raw_ap)
        academy_prog = [_serialize_doc(p) for p in ap_list if p.get('username') == uname]
        purchases = [_serialize_doc(p) for p in store.get('purchases', []) if p.get('username') == uname]
        payments = [_serialize_doc(p) for p in store.get('payments', []) if p.get('username') == uname]
        payments.sort(key=lambda x: x.get('createdAt') or '', reverse=True)
        sessions = [_serialize_doc(s) for s in _get_in_memory_sessions(store) if s.get('username') == uname]
        ratings = [_serialize_doc(r) for r in store.get('ratings', []) if r.get('username') == uname]

    # Include academy:<slug> records stored in db.progress alongside legacy academy_progress
    for p in progress:
        cid = str(p.get('courseId') or '')
        if cid.startswith('academy:'):
            academy_prog.append({**p, 'academyId': cid.split(':', 1)[1]})

    for s in sessions:
        if not s.get('simulatorId'):
            s['simulatorId'] = s.get('attackType') or s.get('labId') or 'simulator'

    topics_by_course = {}
    for t in ALL_40_TOPICS:
        topics_by_course.setdefault(t['academyId'], []).append(t['id'])

    enriched_by_slug = {}
    for ap in academy_prog:
        aid = 'ransomware' if ap.get('academyId') == 'ransomware-defense' else ap.get('academyId')
        if not aid:
            continue
        all_tids = topics_by_course.get(aid, [])
        done_topics = len(ap.get('completedTopics') or [])
        ch_map = ap.get('chapters') if isinstance(ap.get('chapters'), dict) else {}
        done_steps = 0
        for tid in all_tids:
            if tid in (ap.get('completedTopics') or []):
                done_steps += 4
            elif tid in ch_map and isinstance(ch_map[tid], dict):
                done_steps += sum(1 for k in ('learn', 'exercises', 'practical', 'simulator') if ch_map[tid].get(k))
        pct = round((done_steps / (len(all_tids) * 4)) * 100, 1) if all_tids else 0.0
        prev = enriched_by_slug.get(aid)
        if not prev or pct >= prev['percent']:
            enriched_by_slug[aid] = {
                'courseSlug': aid,
                'courseTitle': ALL_40_METADATA.get(aid, {}).get('title', aid),
                'completedTopics': done_topics,
                'totalTopics': len(all_tids),
                'percent': pct,
                'updatedAt': ap.get('updatedAt') or ap.get('lastUpdated') or '',
            }
    enriched_academy = list(enriched_by_slug.values())

    for pur in purchases:
        slug = pur.get('courseSlug')
        pur['courseTitle'] = ALL_40_METADATA.get(slug, {}).get('title', slug)

    for pay in payments:
        slug = pay.get('courseSlug')
        pay['courseTitle'] = ALL_40_METADATA.get(slug, {}).get('title', slug)

    total_spent_inr = sum(int(pay.get('amountPaise', 0)) // 100 for pay in payments if (pay.get('status') or '').lower() == 'paid')

    return jsonify({
        'success': True,
        'user': sanitize_user(user),
        'progress': progress,
        'academyProgress': enriched_academy,
        'purchases': purchases,
        'payments': payments,
        'sessions': sessions,
        'ratings': ratings,
        'summary': {
            'totalSpentInr': total_spent_inr,
            'enrolledCoursesCount': len({p.get('courseSlug') for p in purchases} | {a['courseSlug'] for a in enriched_academy}),
        }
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
    log_security_event(
        'admin_role_change',
        severity='high',
        username=target.get('username', ''),
        summary=f"@{admin_user.get('username')} changed role for @{target.get('username')} to {new_role}",
        details={'role': new_role}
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
    log_security_event(
        'user_suspended' if disabled else 'user_reactivated',
        severity='high' if disabled else 'medium',
        username=target.get('username', ''),
        summary=f"@{admin_user.get('username')} {'suspended' if disabled else 'reactivated'} @{target.get('username')}",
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


def _load_filtered_payments(db):
    expire_stale_payments(db)
    status_filter = normalize_payment_status_filter(request.args.get('status'))
    course_filter = (request.args.get('course') or '').strip()
    if course_filter == 'ransomware-defense':
        course_filter = 'ransomware'
    user_filter = (request.args.get('user') or '').strip().lower()
    search = (request.args.get('search') or '').strip().lower()
    date_from = (request.args.get('dateFrom') or '').strip()
    date_to = (request.args.get('dateTo') or '').strip()

    if db is not None:
        # Compute overall summary via MongoDB aggregation
        summary_rows = list(db.payments.aggregate([
            {'$group': {
                '_id': {'$toLower': {'$ifNull': ['$status', 'created']}},
                'count': {'$sum': 1},
                'amountPaise': {'$sum': {'$ifNull': ['$amountPaise', 0]}},
                'refundPaise': {'$sum': {'$ifNull': ['$refundAmountPaise', {'$ifNull': ['$amountPaise', 0]}]}},
            }}
        ]))
        summary_map = {r['_id']: r for r in summary_rows}
        summary = {
            'totalTransactions': sum(int(r['count']) for r in summary_rows),
            'paidCount': int(summary_map.get('paid', {}).get('count', 0)),
            'processingCount': int(summary_map.get('processing', {}).get('count', 0)),
            'pendingCount': int(summary_map.get('processing', {}).get('count', 0)),
            'createdCount': int(summary_map.get('created', {}).get('count', 0)),
            'failedCount': int(summary_map.get('failed', {}).get('count', 0)),
            'refundedCount': int(summary_map.get('refunded', {}).get('count', 0)),
            'totalRevenueInr': int(summary_map.get('paid', {}).get('amountPaise', 0)) // 100,
            'refundedAmountInr': int(summary_map.get('refunded', {}).get('refundPaise', 0)) // 100,
        }

        query = {}
        if status_filter and status_filter != 'all':
            query['status'] = status_filter
        if course_filter and course_filter != 'all':
            query['courseSlug'] = course_filter
        if user_filter:
            query['username'] = {'$regex': re.escape(user_filter), '$options': 'i'}
        if date_from or date_to:
            c_cond = {}
            if date_from:
                c_cond['$gte'] = date_from
            if date_to:
                c_cond['$lte'] = f"{date_to}\uffff"
            query['createdAt'] = c_cond

        docs = [
            {k: v for k, v in d.items() if k != '_id'}
            for d in db.payments.find(query).sort('createdAt', -1)
        ]
        unames = list({d.get('username') for d in docs if d.get('username')})
        users = list(db.users.find({'username': {'$in': unames}}, {'_id': 0, 'username': 1, 'fullname': 1, 'email': 1})) if unames else []
    else:
        store = get_in_memory_store()
        all_docs = [dict(d) for d in store.get('payments', [])]
        all_docs.sort(key=lambda x: x.get('createdAt') or '', reverse=True)
        summary = {
            'totalTransactions': len(all_docs),
            'paidCount': sum(1 for d in all_docs if (d.get('status') or '').lower() == 'paid'),
            'processingCount': sum(1 for d in all_docs if (d.get('status') or '').lower() == 'processing'),
            'pendingCount': sum(1 for d in all_docs if (d.get('status') or '').lower() == 'processing'),
            'createdCount': sum(1 for d in all_docs if (d.get('status') or 'created').lower() == 'created'),
            'failedCount': sum(1 for d in all_docs if (d.get('status') or '').lower() == 'failed'),
            'refundedCount': sum(1 for d in all_docs if (d.get('status') or '').lower() == 'refunded'),
            'totalRevenueInr': sum(int(d.get('amountPaise', 0)) // 100 for d in all_docs if (d.get('status') or '').lower() == 'paid'),
            'refundedAmountInr': sum(int(d.get('refundAmountPaise') or d.get('amountPaise', 0)) // 100 for d in all_docs if (d.get('status') or '').lower() == 'refunded'),
        }
        docs = [
            d for d in all_docs
            if (not status_filter or status_filter == 'all' or (d.get('status') or 'created').lower() == status_filter)
            and (not course_filter or course_filter == 'all' or d.get('courseSlug') == course_filter)
            and (not user_filter or user_filter in (d.get('username') or '').lower())
            and (not date_from or str(d.get('createdAt') or '')[:10] >= date_from)
            and (not date_to or str(d.get('createdAt') or '')[:10] <= date_to)
        ]
        users = store.get('users', [])

    user_lookup = {u.get('username'): {'fullname': u.get('fullname') or u.get('username'), 'email': u.get('email') or ''} for u in users}

    filtered = []
    for d in docs:
        uname = d.get('username') or ''
        cust = user_lookup.get(uname, {'fullname': uname, 'email': ''})
        slug = d.get('courseSlug') or ''
        c_title = ALL_40_METADATA.get(slug, {}).get('title', slug)

        if search:
            haystack = ' '.join([
                str(uname),
                str(cust.get('fullname') or ''),
                str(cust.get('email') or ''),
                str(d.get('orderId') or ''),
                str(d.get('razorpayPaymentId') or ''),
                str(slug),
                str(c_title),
                str(d.get('level') or ''),
            ]).lower()
            if search not in haystack:
                continue

        d['customerName'] = cust.get('fullname') or uname
        d['customerEmail'] = cust.get('email') or ''
        d['courseTitle'] = c_title
        d['accessDays'] = d.get('accessDays', 120)
        filtered.append(d)

    return filtered, summary


@admin_bp.route('/payments', methods=['GET'])
@require_admin
def admin_get_payments():
    db = get_db()
    filtered, summary = _load_filtered_payments(db)
    if 'page' in request.args or 'limit' in request.args:
        page_items, total, page, total_pages = _paginate(filtered, default_limit=15)
    else:
        page_items, total, page, total_pages = filtered, len(filtered), 1, 1
    return jsonify({
        'success': True,
        'payments': page_items,
        'summary': summary,
        'total': total,
        'page': page,
        'totalPages': total_pages,
    })


@admin_bp.route('/payments/export', methods=['GET'])
@require_admin
def admin_export_payments_csv():
    db = get_db()
    filtered, _ = _load_filtered_payments(db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(['Date', 'Username', 'Customer Name', 'Customer Email', 'Course', 'Level', 'Access Days', 'Amount (INR)', 'Order ID', 'Payment ID', 'Status', 'Status Details'])
    status_label_map = {
        'paid': 'Success',
        'processing': 'Processing (Amount on Hold)',
        'failed': 'Failed',
        'refunded': 'Refunded',
        'created': 'Awaiting (<5m)',
    }
    for p in filtered:
        amt = p.get('priceInr') if p.get('priceInr') is not None else (int(p.get('amountPaise', 0)) // 100)
        st_low = (p.get('status') or 'created').lower()
        writer.writerow([
            (p.get('createdAt') or '')[:19].replace('T', ' '),
            p.get('username') or '',
            p.get('customerName') or '',
            p.get('customerEmail') or '',
            p.get('courseTitle') or p.get('courseSlug') or '',
            p.get('level') or '',
            p.get('accessDays', 120),
            amt,
            p.get('orderId') or '',
            p.get('razorpayPaymentId') or '',
            status_label_map.get(st_low, st_low),
            p.get('failureReason') or p.get('statusReason') or '',
        ])
    return Response(
        buf.getvalue(),
        mimetype='text/csv; charset=utf-8',
        headers={'Content-Disposition': 'attachment; filename="payments-export.csv"'}
    )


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


def _parse_promo_fields(data, is_create=True):
    fields = {}
    if is_create or 'title' in data:
        title = (data.get('title') or '').strip()
        if not title or len(title) > 120:
            return None, 'Headline title (1-120 chars) is required.'
        fields['title'] = title

    if is_create or 'subtitle' in data:
        subtitle = (data.get('subtitle') or '').strip()
        if len(subtitle) > 240:
            return None, 'Subtitle must be under 240 characters.'
        fields['subtitle'] = subtitle

    if is_create or 'courseSlug' in data:
        course_slug = (data.get('courseSlug') or 'all').strip()
        if course_slug == 'ransomware-defense':
            course_slug = 'ransomware'
        if course_slug != 'all' and course_slug not in ALL_40_METADATA:
            return None, 'Invalid course selection.'
        fields['courseSlug'] = course_slug

    if is_create or 'level' in data:
        level = (data.get('level') or 'all').strip().lower()
        if level not in ('all', 'beginner', 'intermediate', 'advanced'):
            return None, 'Invalid level selection.'
        fields['level'] = level

    if is_create or 'discountPercent' in data:
        try:
            discount_pct = int(data.get('discountPercent', 0))
        except (TypeError, ValueError):
            return None, 'Discount percent must be a number between 0 and 90.'
        if discount_pct < 0 or discount_pct > 90:
            return None, 'Discount percent must be between 0 and 90.'
        fields['discountPercent'] = discount_pct

    if is_create or 'theme' in data:
        theme = (data.get('theme') or 'cyan').strip().lower()
        fields['theme'] = theme if theme in ('cyan', 'crimson', 'emerald', 'purple') else 'cyan'

    if is_create or 'posterImage' in data:
        poster_image = _valid_poster_image(data.get('posterImage'))
        if poster_image is None:
            return None, 'Poster image must be a valid image URL or uploaded PNG/JPG/WebP under 400 KB.'
        fields['posterImage'] = poster_image

    if is_create or 'badgeText' in data:
        badge_text = (data.get('badgeText') or '').strip()[:32]
        if not badge_text and 'discountPercent' in fields:
            disc = fields['discountPercent']
            badge_text = f'{disc}% OFF' if disc > 0 else 'FEATURED'
        fields['badgeText'] = badge_text

    if is_create or 'startsAt' in data:
        fields['startsAt'] = (data.get('startsAt') or '').strip()

    if is_create or 'expiresAt' in data:
        fields['expiresAt'] = (data.get('expiresAt') or '').strip()

    if is_create or 'active' in data:
        fields['active'] = bool(data.get('active', True))

    return fields, None


@admin_bp.route('/promotions', methods=['GET'])
@require_admin
def admin_get_promotions():
    db = get_db()
    if db is not None:
        docs = [_serialize_doc(d) for d in db.course_promotions.find({}).sort('createdAt', -1)]
        payments = list(db.payments.find({}, {'promoId': 1, 'courseSlug': 1, 'level': 1, 'discountPercent': 1, 'amountPaise': 1, 'status': 1, 'createdAt': 1}))
    else:
        store = get_in_memory_store()
        docs = [dict(d) for d in store.get('course_promotions', [])]
        docs.sort(key=lambda x: x.get('createdAt') or '', reverse=True)
        payments = store.get('payments', [])

    now_dt = datetime.datetime.utcnow()
    for d in docs:
        pid = str(d.get('id') or d.get('_id') or '')
        slug = d.get('courseSlug') or 'all'
        d['courseTitle'] = 'All 40 Courses' if slug == 'all' else ALL_40_METADATA.get(slug, {}).get('title', slug)

        # Schedule & expiry evaluation
        is_scheduled = False
        is_expired = False
        starts = (d.get('startsAt') or '').strip()
        if starts:
            try:
                st_str = starts if 'T' in starts else f"{starts}T00:00:00"
                is_scheduled = datetime.datetime.fromisoformat(st_str.replace('Z', '')) > now_dt
            except Exception:
                pass
        exp = (d.get('expiresAt') or '').strip()
        if exp:
            try:
                exp_str = exp if 'T' in exp else f"{exp}T23:59:59"
                is_expired = datetime.datetime.fromisoformat(exp_str.replace('Z', '')) < now_dt
            except Exception:
                pass
        d['isScheduled'] = is_scheduled
        d['isExpired'] = is_expired

        # Offer usage attribution (exact promoId match first, fallback to discounted order matching)
        matched = [
            p for p in payments
            if str(p.get('promoId') or '') == pid
            or (not p.get('promoId') and int(p.get('discountPercent') or 0) == int(d.get('discountPercent') or 0) and int(d.get('discountPercent') or 0) > 0 and (slug == 'all' or p.get('courseSlug') == slug) and str(p.get('createdAt') or '') >= str(d.get('createdAt') or ''))
        ]
        paid_m = [p for p in matched if (p.get('status') or '').lower() == 'paid']
        d['usageCount'] = len(matched)
        d['paidUsageCount'] = len(paid_m)
        d['revenueInr'] = sum(int(p.get('amountPaise', 0)) // 100 for p in paid_m)

    courses_options = [{'slug': s, 'title': m.get('title', s)} for s, m in sorted(ALL_40_METADATA.items(), key=lambda kv: kv[1].get('title', kv[0]))]
    return jsonify({'success': True, 'promotions': docs, 'courses': courses_options})


@admin_bp.route('/promotions', methods=['POST'])
@require_admin
def admin_create_promotion():
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    fields, err = _parse_promo_fields(data, is_create=True)
    if err:
        return jsonify({'success': False, 'error': err}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    doc = {
        **fields,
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

    slug = doc['courseSlug']
    doc['courseTitle'] = 'All 40 Courses' if slug == 'all' else ALL_40_METADATA.get(slug, {}).get('title', slug)
    _log_admin_action(
        admin_user,
        action='promotion_create',
        target_type='course_promotion',
        target_id=doc['id'],
        reason=f"{doc['title']} ({slug}:{doc['level']}, {doc['discountPercent']}% off)"
    )
    return jsonify({'success': True, 'promotion': doc}), 201


@admin_bp.route('/promotions/<promo_id>', methods=['PATCH'])
@require_admin
def admin_update_promotion(promo_id):
    admin_user = get_current_user_from_req()
    data = request.get_json() or {}
    fields, err = _parse_promo_fields(data, is_create=False)
    if err:
        return jsonify({'success': False, 'error': err}), 400

    updates = {**fields, 'updatedAt': datetime.datetime.utcnow().isoformat()}

    db = get_db()
    if db is not None:
        try:
            oid = ObjectId(promo_id)
        except Exception:
            return jsonify({'success': False, 'error': 'Invalid promotion ID.'}), 400
        res = db.course_promotions.update_one({'_id': oid}, {'$set': updates})
        if res.matched_count == 0:
            return jsonify({'success': False, 'error': 'Promotion not found.'}), 404
        updated_doc = _serialize_doc(db.course_promotions.find_one({'_id': oid}))
    else:
        promos = get_in_memory_store().get('course_promotions', [])
        rec = next((p for p in promos if p.get('id') == promo_id), None)
        if not rec:
            return jsonify({'success': False, 'error': 'Promotion not found.'}), 404
        rec.update(updates)
        updated_doc = dict(rec)

    _log_admin_action(admin_user, action='promotion_update', target_type='course_promotion', target_id=promo_id, reason=str(list(fields.keys())))
    return jsonify({'success': True, 'promotion': updated_doc})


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
