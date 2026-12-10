import datetime
import re
import threading
import time
from app.config import RAZORPAY_WEBHOOK_SECRET
from app.services.payment_lifecycle import expire_stale_payments, normalize_payment_status_filter
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import COURSES_40_DATA, ALL_40_METADATA, ALL_40_TOPICS

# Short-lived TTL cache for expensive MongoDB aggregations (invalidated on mutations).
_CACHE_LOCK = threading.Lock()
_ANALYTICS_CACHE = {}
_CACHE_TTL_SEC = 15.0

SIMULATOR_CATEGORY_MAP = {
    'phishing': 'Social Engineering & Phishing',
    'ransomware': 'Malware & Ransomware',
    'ransomware-academy': 'Malware & Ransomware',
    'trojan': 'Malware & Ransomware',
    'trojan-horse': 'Malware & Ransomware',
    'worm': 'Network & Lateral Movement',
    'botnet': 'Botnet & C2 Operations',
    'mitm': 'Network Interception',
    'sqli': 'Web Exploitation',
    'sql-injection': 'Web Exploitation',
    'password-cracking': 'Credential & Access',
    'incident-response': 'Enterprise Incident Response',
}

TOPIC_COURSE_MAP = {t['id']: t['academyId'] for t in ALL_40_TOPICS}
TOPIC_META_MAP = {
    t['id']: {
        'title': t.get('title', t['id']),
        'courseSlug': t.get('academyId', ''),
        'courseTitle': ALL_40_METADATA.get(t.get('academyId'), {}).get('title', t.get('academyId', '')),
        'level': t.get('level', ''),
        'mode': t.get('mode', ''),
    }
    for t in ALL_40_TOPICS
}


def invalidate_analytics_cache():
    with _CACHE_LOCK:
        _ANALYTICS_CACHE.clear()


def _cache_get(key):
    now_m = time.monotonic()
    with _CACHE_LOCK:
        item = _ANALYTICS_CACHE.get(key)
        if item and (now_m - item[0]) < _CACHE_TTL_SEC:
            return item[1]
    return None


def _cache_set(key, val):
    with _CACHE_LOCK:
        if len(_ANALYTICS_CACHE) > 128:
            _ANALYTICS_CACHE.clear()
        _ANALYTICS_CACHE[key] = (time.monotonic(), val)


def _norm_course_slug(slug):
    if not slug:
        return ''
    s = str(slug).strip()
    if s.startswith('academy:'):
        s = s.split(':', 1)[1]
    if s == 'ransomware-defense':
        return 'ransomware'
    return s


def _sim_category(sim_id):
    if not sim_id:
        return 'Other'
    s = str(sim_id).strip().lower()
    if s in SIMULATOR_CATEGORY_MAP:
        return SIMULATOR_CATEGORY_MAP[s]
    if s in ALL_40_METADATA:
        return ALL_40_METADATA[s].get('category', 'Academy Lab')
    if 'ransom' in s or 'trojan' in s or 'virus' in s or 'malware' in s:
        return 'Malware & Ransomware'
    if 'phish' in s or 'social' in s:
        return 'Social Engineering & Phishing'
    if 'sql' in s or 'xss' in s or 'csrf' in s or 'web' in s:
        return 'Web Exploitation'
    if 'pass' in s or 'brute' in s or 'cred' in s:
        return 'Credential & Access'
    return 'Cyber Range'


def resolve_date_window(range_key='30d', start_str='', end_str='', now=None):
    now = now or datetime.datetime.utcnow()
    end_dt = now
    key = (range_key or '30d').strip().lower()

    if key == 'custom' and start_str:
        try:
            start_dt = datetime.datetime.fromisoformat(start_str[:10])
        except Exception:
            start_dt = now - datetime.timedelta(days=29)
        if end_str:
            try:
                end_dt = datetime.datetime.fromisoformat(end_str[:10]).replace(hour=23, minute=59, second=59)
            except Exception:
                end_dt = now
        if start_dt > end_dt:
            start_dt, end_dt = end_dt, start_dt
    elif key == '7d':
        start_dt = (now - datetime.timedelta(days=6)).replace(hour=0, minute=0, second=0, microsecond=0)
    elif key == '90d':
        start_dt = (now - datetime.timedelta(days=89)).replace(hour=0, minute=0, second=0, microsecond=0)
    elif key == 'year':
        start_dt = datetime.datetime(now.year, 1, 1)
    elif key == 'all':
        start_dt = datetime.datetime(now.year - 1, 1, 1)
    else:
        key = '30d'
        start_dt = (now - datetime.timedelta(days=29)).replace(hour=0, minute=0, second=0, microsecond=0)

    return key, start_dt, end_dt


def _date_buckets(start_dt, end_dt):
    span_days = max(1, (end_dt.date() - start_dt.date()).days + 1)
    if span_days > 180:
        span_days = 180
        start_d = end_dt.date() - datetime.timedelta(days=179)
    else:
        start_d = start_dt.date()
    return [(start_d + datetime.timedelta(days=i)).isoformat() for i in range(span_days)]


def _in_window(ts_str, start_iso, end_iso):
    s = str(ts_str or '')
    if not s:
        return False
    d = s[:10]
    return start_iso[:10] <= d <= end_iso[:10]


def _mongo_date_slice(field, length=10):
    fref = f'${field}'
    return {
        '$cond': [
            {'$eq': [{'$type': fref}, 'date']},
            {'$dateToString': {'format': '%Y-%m-%d' if length == 10 else '%Y-%m', 'date': fref}},
            {
                '$cond': [
                    {'$eq': [{'$type': fref}, 'string']},
                    {'$substrCP': [fref, 0, length]},
                    ''
                ]
            }
        ]
    }


def _mongo_coalesce_sim_id():
    return {
        '$ifNull': [
            '$simulatorId',
            {'$ifNull': ['$attackType', {'$ifNull': ['$labId', 'unknown']}]}
        ]
    }


def _extract_academy_progress_rows(db):
    """
    Collects unified academy topic progress from BOTH db.progress (where academy.py writes
    courseId='academy:<slug>') and legacy db.academy_progress without fetching heavy arrays.
    """
    proj = {
        '_id': 0,
        'username': 1,
        'courseId': 1,
        'academyId': 1,
        'completedTopics': 1,
        'completedChapters': 1,
        'chapters': 1,
        'updatedAt': 1,
        'lastUpdated': 1,
        'completed': 1,
    }
    academy_docs = []
    legacy_prog_docs = []

    if db is not None:
        for d in db.progress.find({}, proj):
            cid = str(d.get('courseId') or '')
            if cid.startswith('academy:') or d.get('academyId'):
                academy_docs.append(d)
            else:
                legacy_prog_docs.append(d)
        for d in db.academy_progress.find({}, proj):
            academy_docs.append(d)
    else:
        store = get_in_memory_store()
        for d in store.get('progress', []):
            cid = str(d.get('courseId') or '')
            if cid.startswith('academy:') or d.get('academyId'):
                academy_docs.append(d)
            else:
                legacy_prog_docs.append(d)
        raw_ap = store.get('academy_progress', {})
        extra_ap = list(raw_ap.values()) if isinstance(raw_ap, dict) else list(raw_ap)
        academy_docs.extend(extra_ap)

    return academy_docs, legacy_prog_docs


def _compute_topic_completion_map(academy_prog_docs, user_filter='', course_filter=''):
    topics_by_course = {}
    for t in ALL_40_TOPICS:
        topics_by_course.setdefault(t['academyId'], []).append(t['id'])

    uf = user_filter.strip().lower()
    cf = _norm_course_slug(course_filter)

    # Deduplicate per (username, courseSlug) keeping richest/latest progress
    merged = {}
    for doc in academy_prog_docs:
        aid = _norm_course_slug(doc.get('academyId') or doc.get('courseId') or '')
        if not aid or aid not in ALL_40_METADATA:
            continue
        if cf and cf != 'all' and aid != cf:
            continue
        uname = doc.get('username') or ''
        if not uname:
            continue
        if uf and uf not in uname.lower():
            continue

        all_tids = topics_by_course.get(aid, [])
        chapters = doc.get('chapters') if isinstance(doc.get('chapters'), dict) else {}
        completed_topics = set(doc.get('completedTopics') or [])
        total_steps = len(all_tids) * 4
        done_steps = 0
        for tid in all_tids:
            if tid in completed_topics:
                done_steps += 4
            elif tid in chapters and isinstance(chapters[tid], dict):
                done_steps += sum(1 for k in ('learn', 'exercises', 'practical', 'simulator') if chapters[tid].get(k))
        pct = round((done_steps / total_steps) * 100, 1) if total_steps > 0 else 0.0
        updated_at = doc.get('updatedAt') or doc.get('lastUpdated') or ''

        key = (uname.lower(), aid)
        prev = merged.get(key)
        if not prev or pct > prev['percent'] or (pct == prev['percent'] and updated_at > prev['updatedAt']):
            merged[key] = {
                'username': uname,
                'courseSlug': aid,
                'percent': pct,
                'completedTopics': len(completed_topics),
                'totalTopics': len(all_tids),
                'completed': len(completed_topics) >= len(all_tids) and len(all_tids) > 0,
                'updatedAt': updated_at,
            }

    learners_by_course = {}
    for entry in merged.values():
        learners_by_course.setdefault(entry['courseSlug'], []).append(entry)
    return learners_by_course


# ============================================================
# 1. USER INTELLIGENCE (MongoDB Aggregation + Fallback)
# ============================================================
def _compute_user_intelligence(db, start_dt, end_dt, now, user_filter=''):
    date_labels = _date_buckets(start_dt, end_dt)
    start_d = date_labels[0]
    end_d = date_labels[-1]
    today_d = now.strftime('%Y-%m-%d')
    wau_d = (now - datetime.timedelta(days=6)).strftime('%Y-%m-%d')
    mau_d = (now - datetime.timedelta(days=29)).strftime('%Y-%m-%d')
    uf = (user_filter or '').strip()

    user_match = {'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}

    reg_by_day = {d: 0 for d in date_labels}
    dau_sets = {d: set() for d in date_labels}
    today_active = set()
    wau_set = set()
    mau_set = set()

    total_users = 0
    suspended_users = 0
    new_today = 0
    new_week = 0
    new_month = 0
    new_window = 0
    users_before_window = 0

    def _record_activity(uname, date_str):
        if not uname or not date_str or len(date_str) < 10:
            return
        d10 = date_str[:10]
        if uf and uf.lower() not in uname.lower():
            return
        if d10 == today_d:
            today_active.add(uname)
        if wau_d <= d10 <= today_d:
            wau_set.add(uname)
        if mau_d <= d10 <= today_d:
            mau_set.add(uname)
        if d10 in dau_sets:
            dau_sets[d10].add(uname)

    if db is not None:
        # 1a. Aggregate users via MongoDB $facet
        created_d_expr = _mongo_date_slice('createdAt', 10)
        last_login_d_expr = _mongo_date_slice('lastLoginDate', 10)
        updated_d_expr = _mongo_date_slice('updatedAt', 10)
        pipeline = []
        if user_match:
            pipeline.append({'$match': user_match})
        pipeline.append({
            '$project': {
                'username': 1,
                'disabled': {'$ifNull': ['$disabled', False]},
                'createdD': created_d_expr,
                'lastLoginD': last_login_d_expr,
                'updatedD': updated_d_expr,
            }
        })
        pipeline.append({
            '$facet': {
                'totals': [
                    {
                        '$group': {
                            '_id': None,
                            'total': {'$sum': 1},
                            'suspended': {'$sum': {'$cond': ['$disabled', 1, 0]}},
                            'newToday': {'$sum': {'$cond': [{'$eq': ['$createdD', today_d]}, 1, 0]}},
                            'newWeek': {'$sum': {'$cond': [{'$and': [{'$gte': ['$createdD', wau_d]}, {'$lte': ['$createdD', today_d]}]}, 1, 0]}},
                            'newMonth': {'$sum': {'$cond': [{'$and': [{'$gte': ['$createdD', mau_d]}, {'$lte': ['$createdD', today_d]}]}, 1, 0]}},
                            'newWindow': {'$sum': {'$cond': [{'$and': [{'$gte': ['$createdD', start_d]}, {'$lte': ['$createdD', end_d]}]}, 1, 0]}},
                            'beforeWindow': {'$sum': {'$cond': [{'$lt': ['$createdD', start_d]}, 1, 0]}},
                        }
                    }
                ],
                'dailyReg': [
                    {'$match': {'createdD': {'$gte': start_d, '$lte': end_d}}},
                    {'$group': {'_id': '$createdD', 'count': {'$sum': 1}}},
                ],
                'activityPairs': [
                    {'$project': {'username': 1, 'dates': ['$lastLoginD', '$updatedD', '$createdD']}},
                    {'$unwind': '$dates'},
                    {'$match': {'dates': {'$ne': ''}}},
                    {'$group': {'_id': {'d': '$dates', 'u': '$username'}}},
                ],
            }
        })
        res = list(db.users.aggregate(pipeline))
        facet = res[0] if res else {}
        totals_row = (facet.get('totals') or [{}])[0]
        total_users = int(totals_row.get('total') or 0)
        suspended_users = int(totals_row.get('suspended') or 0)
        new_today = int(totals_row.get('newToday') or 0)
        new_week = int(totals_row.get('newWeek') or 0)
        new_month = int(totals_row.get('newMonth') or 0)
        new_window = int(totals_row.get('newWindow') or 0)
        users_before_window = int(totals_row.get('beforeWindow') or 0)

        for r in facet.get('dailyReg', []):
            if r['_id'] in reg_by_day:
                reg_by_day[r['_id']] = int(r['count'])
        for pair in facet.get('activityPairs', []):
            _record_activity(pair['_id'].get('u'), pair['_id'].get('d'))

        # 1b. Aggregate user activity from sessions, progress, and exercise_submissions
        earliest_d = min(start_d, mau_d)
        for coll, field in (
            (db.sessions, 'startedAt'),
            (db.sessions, 'endedAt'),
            (db.progress, 'updatedAt'),
            (db.academy_progress, 'updatedAt'),
            (db.exercise_submissions, 'createdAt'),
        ):
            d_expr = _mongo_date_slice(field, 10)
            p_match = {'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}
            agg = [
                {'$match': p_match} if p_match else {'$match': {}},
                {'$project': {'u': '$username', 'd': d_expr}},
                {'$match': {'u': {'$nin': [None, '', 'anonymous_trainee']}, 'd': {'$gte': earliest_d}}},
                {'$group': {'_id': {'d': '$d', 'u': '$u'}}},
            ]
            for row in coll.aggregate(agg):
                _record_activity(row['_id'].get('u'), row['_id'].get('d'))
    else:
        store = get_in_memory_store()
        users = store.get('users', [])
        if uf:
            users = [u for u in users if uf.lower() in (u.get('username') or '').lower()]
        total_users = len(users)
        suspended_users = sum(1 for u in users if u.get('disabled'))
        for u in users:
            uname = u.get('username')
            cd = str(u.get('createdAt') or '')[:10]
            if cd == today_d:
                new_today += 1
            if wau_d <= cd <= today_d:
                new_week += 1
            if mau_d <= cd <= today_d:
                new_month += 1
            if start_d <= cd <= end_d:
                new_window += 1
                if cd in reg_by_day:
                    reg_by_day[cd] += 1
            elif cd and cd < start_d:
                users_before_window += 1
            for field in ('lastLoginDate', 'updatedAt', 'createdAt'):
                _record_activity(uname, str(u.get(field) or ''))

        raw_sess = store.get('sessions', {})
        sess_vals = list(raw_sess.values()) if isinstance(raw_sess, dict) else list(raw_sess)
        for s in sess_vals:
            _record_activity(s.get('username'), str(s.get('startedAt') or ''))
            _record_activity(s.get('username'), str(s.get('endedAt') or ''))
        for p in store.get('progress', []):
            _record_activity(p.get('username'), str(p.get('updatedAt') or p.get('lastUpdated') or ''))
        raw_ap = store.get('academy_progress', {})
        ap_vals = list(raw_ap.values()) if isinstance(raw_ap, dict) else list(raw_ap)
        for ap in ap_vals:
            _record_activity(ap.get('username'), str(ap.get('updatedAt') or ''))
        for ex in store.get('exercise_submissions', []):
            _record_activity(ex.get('username'), str(ex.get('createdAt') or ''))

    # Active users <= 7d excluding disabled accounts
    disabled_names = set()
    if db is not None:
        for d in db.users.find({'disabled': True}, {'username': 1}):
            if d.get('username'):
                disabled_names.add(d['username'])
    else:
        for u in get_in_memory_store().get('users', []):
            if u.get('disabled') and u.get('username'):
                disabled_names.add(u['username'])

    active_7d = len([u for u in wau_set if u not in disabled_names])
    if active_7d > max(0, total_users - suspended_users):
        active_7d = max(0, total_users - suspended_users)
    active_30d = min(max(0, total_users - suspended_users), len([u for u in mau_set if u not in disabled_names]))
    inactive_users = max(0, total_users - active_7d - suspended_users)
    inactive_30d = max(0, total_users - active_30d - suspended_users)
    dau_today = len([u for u in today_active if u not in disabled_names])
    wau_count = len(wau_set)
    mau_count = len(mau_set)
    stickiness = round((dau_today / mau_count) * 100, 1) if mau_count > 0 else 0.0

    # Cumulative User Growth chart
    running_total = users_before_window
    user_growth_trend = []
    registration_trend = []
    for d in date_labels:
        c = reg_by_day[d]
        running_total += c
        registration_trend.append({'date': d, 'count': c})
        user_growth_trend.append({'date': d, 'count': running_total, 'newCount': c})

    return {
        'metrics': {
            'totalUsers': total_users,
            'newSignupsToday': new_today,
            'newSignupsWeek': new_week,
            'newSignupsMonth': new_month,
            'newRegistrationsWindow': new_window,
            'dauToday': dau_today,
            'weeklyActiveUsers': wau_count,
            'monthlyActiveUsers': mau_count,
            'stickinessPercent': stickiness,
            'activeUsers': active_7d,
            'inactiveUsers': inactive_users,
            'inactive30dUsers': inactive_30d,
            'nonActiveUsers': max(0, total_users - active_7d),
            'suspendedUsers': suspended_users,
        },
        'charts': {
            'registrationTrend': registration_trend,
            'userGrowthTrend': user_growth_trend,
            'dailyActiveUsers': [{'date': d, 'count': len(dau_sets[d])} for d in date_labels],
        }
    }


# ============================================================
# 2. REVENUE INTELLIGENCE (MongoDB Aggregation + Fallback)
# ============================================================
def _compute_revenue_intelligence(db, start_dt, end_dt, now, course_filter='', user_filter='', status_filter=''):
    expire_stale_payments(db, now=now)
    date_labels = _date_buckets(start_dt, end_dt)
    start_d = date_labels[0]
    end_d = date_labels[-1]

    month_keys = []
    cur_y, cur_m = now.year, now.month
    for offset in range(5, -1, -1):
        m = cur_m - offset
        y = cur_y
        while m <= 0:
            m += 12
            y -= 1
        month_keys.append(f"{y:04d}-{m:02d}")

    cf = _norm_course_slug(course_filter)
    uf = (user_filter or '').strip()
    sf = normalize_payment_status_filter(status_filter)

    base_match = {}
    if cf and cf != 'all':
        base_match['courseSlug'] = cf
    if uf:
        base_match['username'] = {'$regex': re.escape(uf), '$options': 'i'}
    if sf and sf != 'all':
        base_match['status'] = sf

    daily_map = {
        d: {'date': d, 'count': 0, 'paidCount': 0, 'processingCount': 0, 'failedCount': 0, 'pendingCount': 0, 'refundedCount': 0, 'revenueInr': 0}
        for d in date_labels
    }
    rev_by_month = {mk: {'month': mk, 'revenueInr': 0, 'paidCount': 0, 'totalCount': 0} for mk in month_keys}
    rev_by_course = []
    rev_by_level = {}

    paid_count = processing_count = created_count = failed_count = refunded_count = 0
    total_revenue_inr = refunded_amount_inr = 0

    if db is not None:
        date10 = _mongo_date_slice('createdAt', 10)
        eff_date10 = {
            '$cond': [
                {'$and': [{'$ne': [{'$ifNull': ['$verifiedAt', '']}, '']}, {'$eq': [{'$toLower': {'$ifNull': ['$status', '']}}, 'paid']}]},
                _mongo_date_slice('verifiedAt', 10),
                date10,
            ]
        }
        eff_month = {'$substrCP': [eff_date10, 0, 7]}
        pipeline = [
            {'$match': base_match},
            {
                '$project': {
                    'statusNorm': {'$toLower': {'$ifNull': ['$status', 'created']}},
                    'amountPaise': {'$ifNull': ['$amountPaise', 0]},
                    'refundAmountPaise': {'$ifNull': ['$refundAmountPaise', {'$ifNull': ['$amountPaise', 0]}]},
                    'courseSlug': {'$ifNull': ['$courseSlug', 'unknown']},
                    'level': {'$ifNull': ['$level', 'beginner']},
                    'd10': eff_date10,
                    'm7': eff_month,
                }
            },
            {
                '$facet': {
                    'byStatus': [
                        {
                            '$group': {
                                '_id': '$statusNorm',
                                'count': {'$sum': 1},
                                'amountPaise': {'$sum': '$amountPaise'},
                                'refundPaise': {'$sum': '$refundAmountPaise'},
                            }
                        }
                    ],
                    'daily': [
                        {'$match': {'d10': {'$gte': start_d, '$lte': end_d}}},
                        {
                            '$group': {
                                '_id': '$d10',
                                'count': {'$sum': 1},
                                'paidCount': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'paid']}, 1, 0]}},
                                'processingCount': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'processing']}, 1, 0]}},
                                'failedCount': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'failed']}, 1, 0]}},
                                'refundedCount': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'refunded']}, 1, 0]}},
                                'paidPaise': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'paid']}, '$amountPaise', 0]}},
                            }
                        },
                    ],
                    'monthly': [
                        {'$match': {'m7': {'$in': month_keys}}},
                        {
                            '$group': {
                                '_id': '$m7',
                                'totalCount': {'$sum': 1},
                                'paidCount': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'paid']}, 1, 0]}},
                                'paidPaise': {'$sum': {'$cond': [{'$eq': ['$statusNorm', 'paid']}, '$amountPaise', 0]}},
                            }
                        },
                    ],
                    'byCourse': [
                        {'$match': {'statusNorm': 'paid'}},
                        {'$group': {'_id': '$courseSlug', 'paidCount': {'$sum': 1}, 'paidPaise': {'$sum': '$amountPaise'}}},
                        {'$sort': {'paidPaise': -1, 'paidCount': -1}},
                        {'$limit': 10},
                    ],
                    'byLevel': [
                        {'$match': {'statusNorm': 'paid'}},
                        {'$group': {'_id': '$level', 'paidCount': {'$sum': 1}, 'paidPaise': {'$sum': '$amountPaise'}}},
                    ],
                }
            }
        ]
        res = list(db.payments.aggregate(pipeline))
        facet = res[0] if res else {}

        for row in facet.get('byStatus', []):
            st = row['_id']
            cnt = int(row['count'])
            amt_inr = int(row.get('amountPaise') or 0) // 100
            if st == 'paid':
                paid_count = cnt
                total_revenue_inr = amt_inr
            elif st == 'processing':
                processing_count = cnt
            elif st == 'failed':
                failed_count = cnt
            elif st == 'refunded':
                refunded_count = cnt
                refunded_amount_inr = int(row.get('refundPaise') or row.get('amountPaise') or 0) // 100
            else:
                created_count += cnt

        for row in facet.get('daily', []):
            d = row['_id']
            if d in daily_map:
                proc_d = int(row.get('processingCount') or 0)
                daily_map[d] = {
                    'date': d,
                    'count': int(row['count']),
                    'paidCount': int(row['paidCount']),
                    'processingCount': proc_d,
                    'failedCount': int(row['failedCount']),
                    'pendingCount': proc_d,
                    'refundedCount': int(row['refundedCount']),
                    'revenueInr': int(row['paidPaise']) // 100,
                }

        for row in facet.get('monthly', []):
            mk = row['_id']
            if mk in rev_by_month:
                rev_by_month[mk] = {
                    'month': mk,
                    'revenueInr': int(row['paidPaise']) // 100,
                    'paidCount': int(row['paidCount']),
                    'totalCount': int(row['totalCount']),
                }

        for row in facet.get('byCourse', []):
            slug = row['_id']
            rev_by_course.append({
                'slug': slug,
                'title': ALL_40_METADATA.get(slug, {}).get('title', slug),
                'paidCount': int(row['paidCount']),
                'revenueInr': int(row['paidPaise']) // 100,
            })

        for row in facet.get('byLevel', []):
            rev_by_level[row['_id']] = {
                'level': row['_id'],
                'paidCount': int(row['paidCount']),
                'revenueInr': int(row['paidPaise']) // 100,
            }
    else:
        payments = get_in_memory_store().get('payments', [])
        course_buckets = {}
        for p in payments:
            st = (p.get('status') or 'created').lower()
            slug = p.get('courseSlug') or 'unknown'
            uname = (p.get('username') or '').lower()
            if cf and cf != 'all' and slug != cf:
                continue
            if uf and uf.lower() not in uname:
                continue
            if sf and sf != 'all' and st != sf:
                continue

            paise = int(p.get('amountPaise') or 0)
            inr = paise // 100
            ts = str((p.get('verifiedAt') if st == 'paid' else None) or p.get('createdAt') or '')
            d10 = ts[:10]
            m7 = ts[:7]

            if st == 'paid':
                paid_count += 1
                total_revenue_inr += inr
                cb = course_buckets.setdefault(slug, {'paidCount': 0, 'revenueInr': 0})
                cb['paidCount'] += 1
                cb['revenueInr'] += inr
                lvl = p.get('level') or 'beginner'
                lb = rev_by_level.setdefault(lvl, {'level': lvl, 'paidCount': 0, 'revenueInr': 0})
                lb['paidCount'] += 1
                lb['revenueInr'] += inr
            elif st == 'processing':
                processing_count += 1
            elif st == 'failed':
                failed_count += 1
            elif st == 'refunded':
                refunded_count += 1
                refunded_amount_inr += int(p.get('refundAmountPaise') or paise) // 100
            else:
                created_count += 1

            if d10 in daily_map:
                dm = daily_map[d10]
                dm['count'] += 1
                if st == 'paid':
                    dm['paidCount'] += 1
                    dm['revenueInr'] += inr
                elif st == 'processing':
                    dm['processingCount'] += 1
                    dm['pendingCount'] += 1
                elif st == 'failed':
                    dm['failedCount'] += 1
                elif st == 'refunded':
                    dm['refundedCount'] += 1

            if m7 in rev_by_month:
                rm = rev_by_month[m7]
                rm['totalCount'] += 1
                if st == 'paid':
                    rm['paidCount'] += 1
                    rm['revenueInr'] += inr

        rev_by_course = sorted(
            [{'slug': s, 'title': ALL_40_METADATA.get(s, {}).get('title', s), **v} for s, v in course_buckets.items()],
            key=lambda x: (-x['revenueInr'], -x['paidCount'])
        )[:10]

    total_attempts = paid_count + processing_count + created_count + failed_count + refunded_count
    pay_success_rate = round((paid_count / total_attempts) * 100, 1) if total_attempts > 0 else 0.0
    settled = paid_count + refunded_count
    refund_rate = round((refunded_count / settled) * 100, 1) if settled > 0 else 0.0

    refund_note = (
        'No refunded transactions recorded in database.'
        if refunded_count == 0
        else f'{refunded_count} refunded transaction(s) totaling ₹{refunded_amount_inr}.'
    )
    if not RAZORPAY_WEBHOOK_SECRET:
        refund_note += ' Note: RAZORPAY_WEBHOOK_SECRET is not configured, so Razorpay refund webhooks cannot sync automatically until set.'

    return {
        'metrics': {
            'totalRevenueInr': total_revenue_inr,
            'successfulPayments': paid_count,
            'processingPayments': processing_count,
            'createdPayments': created_count,
            'pendingPayments': processing_count,
            'failedPayments': failed_count,
            'refundedPayments': refunded_count,
            'refundedAmountInr': refunded_amount_inr,
            'refundRatePercent': refund_rate,
            'paymentSuccessRate': pay_success_rate,
            'totalTransactions': total_attempts,
        },
        'refundAnalytics': {
            'available': bool(refunded_count > 0 or RAZORPAY_WEBHOOK_SECRET),
            'refundedCount': refunded_count,
            'refundedAmountInr': refunded_amount_inr,
            'refundRatePercent': refund_rate,
            'webhookConfigured': bool(RAZORPAY_WEBHOOK_SECRET),
            'note': refund_note,
        },
        'charts': {
            'monthlyRevenue': list(rev_by_month.values()),
            'dailyTransactions': [daily_map[d] for d in date_labels],
            'revenueByCourse': rev_by_course,
            'revenueByLevel': [
                rev_by_level.get(lvl, {'level': lvl, 'paidCount': 0, 'revenueInr': 0})
                for lvl in ('beginner', 'intermediate', 'advanced')
            ],
            'paymentSuccessRates': {
                'paid': paid_count,
                'processing': processing_count,
                'failed': failed_count,
                'pending': processing_count,
                'refunded': refunded_count,
                'successRate': pay_success_rate,
            },
        },
    }


# ============================================================
# 3. SIMULATION INTELLIGENCE (MongoDB Aggregation + Fallback)
# ============================================================
def build_simulations_analytics_payload(
    db,
    sim_meta,
    range_key='30d',
    start_str='',
    end_str='',
    simulator_filter='all',
    category_filter='all',
    user_filter='',
    page=1,
    limit=20,
):
    now = datetime.datetime.utcnow()
    resolved_key, start_dt, end_dt = resolve_date_window(range_key, start_str, end_str, now=now)
    date_labels = _date_buckets(start_dt, end_dt)
    start_d = date_labels[0]
    end_d = date_labels[-1]

    month_keys = []
    cur_y, cur_m = now.year, now.month
    for offset in range(5, -1, -1):
        m = cur_m - offset
        y = cur_y
        while m <= 0:
            m += 12
            y -= 1
        month_keys.append(f"{y:04d}-{m:02d}")

    sim_f = (simulator_filter or 'all').strip().lower()
    cat_f = (category_filter or 'all').strip()
    user_f = (user_filter or '').strip()

    sim_title_map = {s['id']: s['title'] for s in sim_meta}
    # Ratings per simulator (via MongoDB aggregate)
    ratings_map = {}
    if db is not None:
        for r in db.ratings.aggregate([
            {'$match': {'targetType': 'simulator', 'hidden': {'$ne': True}}},
            {'$group': {'_id': '$targetId', 'avg': {'$avg': '$stars'}, 'cnt': {'$sum': 1}}},
        ]):
            ratings_map[r['_id']] = {'avg': round(float(r['avg'] or 0), 2), 'cnt': int(r['cnt'] or 0)}
    else:
        r_buckets = {}
        for r in get_in_memory_store().get('ratings', []):
            if r.get('targetType') == 'simulator' and not r.get('hidden'):
                r_buckets.setdefault(r.get('targetId'), []).append(int(r.get('stars') or 0))
        for sid, vals in r_buckets.items():
            ratings_map[sid] = {'avg': round(sum(vals) / len(vals), 2), 'cnt': len(vals)}

    daily_map = {d: {'date': d, 'count': 0, 'started': 0, 'completed': 0, 'won': 0} for d in date_labels}
    monthly_map = {mk: {'month': mk, 'count': 0, 'started': 0, 'completed': 0, 'won': 0} for mk in month_keys}
    per_sim_raw = {}
    recent_sessions = []
    recent_total = 0

    if db is not None:
        base_match = {}
        if user_f:
            base_match['username'] = {'$regex': re.escape(user_f), '$options': 'i'}

        sid_expr = _mongo_coalesce_sim_id()
        eff_date_expr = {
            '$cond': [
                {'$ne': [{'$ifNull': ['$endedAt', '']}, '']},
                _mongo_date_slice('endedAt', 10),
                _mongo_date_slice('startedAt', 10),
            ]
        }
        start_d_expr = _mongo_date_slice('startedAt', 10)
        pipeline = [
            {'$match': base_match},
            {
                '$project': {
                    'sessionId': 1,
                    'username': 1,
                    'sid': sid_expr,
                    'mode': {'$ifNull': ['$mode', 'defense']},
                    'difficulty': {'$ifNull': ['$difficulty', 'medium']},
                    'score': {'$ifNull': ['$score', 0]},
                    'accuracy': {'$ifNull': ['$accuracy', 0]},
                    'timeTaken': {'$ifNull': ['$timeTaken', 0]},
                    'endedAt': 1,
                    'startedAt': 1,
                    'result': '$result',
                    'status': '$status',
                    'isCompleted': {'$or': [{'$ne': [{'$ifNull': ['$endedAt', None]}, None]}, {'$eq': ['$status', 'completed']}]},
                    'isWon': {'$or': [{'$eq': ['$result', 'won']}, {'$eq': ['$status', 'won']}]},
                    'effD': eff_date_expr,
                    'startD': start_d_expr,
                    'effM': {'$substrCP': [eff_date_expr, 0, 7]},
                }
            },
        ]
        # Apply simulator/category/window filter inside pipeline for consistent metrics & charts
        post_match = {}
        if sim_f and sim_f != 'all':
            post_match['sid'] = sim_f
        elif cat_f and cat_f != 'all':
            matching_sids = [
                k for k in set(list(sim_title_map.keys()) + list(SIMULATOR_CATEGORY_MAP.keys()))
                if _sim_category(k) == cat_f
            ]
            if matching_sids:
                post_match['sid'] = {'$in': matching_sids}

        if post_match:
            pipeline.append({'$match': post_match})

        window_cond = {'effD': {'$gte': start_d, '$lte': end_d}}
        pipeline.append({
            '$facet': {
                'bySim': [
                    {'$match': window_cond} if resolved_key != 'all' else {'$match': {}},
                    {
                        '$group': {
                            '_id': '$sid',
                            'totalRuns': {'$sum': 1},
                            'completedRuns': {'$sum': {'$cond': ['$isCompleted', 1, 0]}},
                            'wonRuns': {'$sum': {'$cond': ['$isWon', 1, 0]}},
                            'lostRuns': {'$sum': {'$cond': [{'$and': ['$isCompleted', {'$not': ['$isWon']}]}, 1, 0]}},
                            'scoreSum': {'$sum': {'$cond': ['$isCompleted', '$score', 0]}},
                            'bestScore': {'$max': '$score'},
                            'durSum': {'$sum': {'$cond': ['$isCompleted', '$timeTaken', 0]}},
                            'learners': {'$addToSet': '$username'},
                        }
                    },
                ],
                'daily': [
                    {'$match': {'effD': {'$gte': start_d, '$lte': end_d}}},
                    {
                        '$group': {
                            '_id': '$effD',
                            'started': {'$sum': 1},
                            'completed': {'$sum': {'$cond': ['$isCompleted', 1, 0]}},
                            'won': {'$sum': {'$cond': ['$isWon', 1, 0]}},
                        }
                    },
                ],
                'monthly': [
                    {'$match': {'effM': {'$in': month_keys}}},
                    {
                        '$group': {
                            '_id': '$effM',
                            'started': {'$sum': 1},
                            'completed': {'$sum': {'$cond': ['$isCompleted', 1, 0]}},
                            'won': {'$sum': {'$cond': ['$isWon', 1, 0]}},
                        }
                    },
                ],
                'recentCount': [
                    {'$match': window_cond} if resolved_key != 'all' else {'$match': {}},
                    {'$count': 'n'},
                ],
                'recentPage': [
                    {'$match': window_cond} if resolved_key != 'all' else {'$match': {}},
                    {'$sort': {'startedAt': -1}},
                    {'$skip': max(0, (page - 1) * limit)},
                    {'$limit': limit},
                    {'$project': {'_id': 0, 'sessionId': 1, 'username': 1, 'sid': 1, 'mode': 1, 'difficulty': 1, 'score': 1, 'accuracy': 1, 'timeTaken': 1, 'status': 1, 'result': 1, 'startedAt': 1, 'endedAt': 1}},
                ],
            }
        })
        res = list(db.sessions.aggregate(pipeline))
        facet = res[0] if res else {}

        for row in facet.get('bySim', []):
            sid = row['_id'] or 'unknown'
            per_sim_raw[sid] = {
                'totalRuns': int(row['totalRuns']),
                'completedRuns': int(row['completedRuns']),
                'wonRuns': int(row['wonRuns']),
                'lostRuns': int(row['lostRuns']),
                'scoreSum': float(row['scoreSum'] or 0),
                'bestScore': float(row['bestScore'] or 0),
                'durSum': float(row['durSum'] or 0),
                'learners': {u for u in (row.get('learners') or []) if u and u != 'anonymous_trainee'},
            }
        for row in facet.get('daily', []):
            d = row['_id']
            if d in daily_map:
                daily_map[d] = {'date': d, 'count': int(row['started']), 'started': int(row['started']), 'completed': int(row['completed']), 'won': int(row['won'])}
        for row in facet.get('monthly', []):
            mk = row['_id']
            if mk in monthly_map:
                monthly_map[mk] = {'month': mk, 'count': int(row['started']), 'started': int(row['started']), 'completed': int(row['completed']), 'won': int(row['won'])}

        recent_total = int(((facet.get('recentCount') or [{}])[0]).get('n') or 0)
        for doc in facet.get('recentPage', []):
            sid = doc.get('sid') or 'unknown'
            recent_sessions.append({
                'sessionId': doc.get('sessionId', ''),
                'username': doc.get('username', ''),
                'simulatorId': sid,
                'title': sim_title_map.get(sid, sid.replace('-', ' ').title()),
                'category': _sim_category(sid),
                'mode': doc.get('mode', 'defense'),
                'difficulty': doc.get('difficulty', 'medium'),
                'score': doc.get('score', 0),
                'accuracy': doc.get('accuracy', 0),
                'timeTaken': doc.get('timeTaken', 0),
                'result': doc.get('result') or doc.get('status') or 'in-progress',
                'startedAt': doc.get('startedAt') or '',
                'endedAt': doc.get('endedAt') or '',
            })
    else:
        raw_sess = get_in_memory_store().get('sessions', {})
        sessions = list(raw_sess.values()) if isinstance(raw_sess, dict) else list(raw_sess)
        matching_list = []
        for s in sessions:
            sid = _norm_sim(s) or 'unknown'
            cat = _sim_category(sid)
            uname = s.get('username') or ''
            if user_f and user_f.lower() not in uname.lower():
                continue
            if sim_f and sim_f != 'all' and sid.lower() != sim_f:
                continue
            if cat_f and cat_f != 'all' and cat != cat_f:
                continue
            eff_ts = str(s.get('endedAt') or s.get('startedAt') or '')
            eff_d = eff_ts[:10]
            eff_m = eff_ts[:7]
            is_comp = bool(s.get('endedAt') or s.get('status') == 'completed')
            is_won = bool(s.get('result') == 'won' or s.get('status') == 'won')

            if eff_d in daily_map:
                daily_map[eff_d]['count'] += 1
                daily_map[eff_d]['started'] += 1
                if is_comp:
                    daily_map[eff_d]['completed'] += 1
                if is_won:
                    daily_map[eff_d]['won'] += 1
            if eff_m in monthly_map:
                monthly_map[eff_m]['count'] += 1
                monthly_map[eff_m]['started'] += 1
                if is_comp:
                    monthly_map[eff_m]['completed'] += 1
                if is_won:
                    monthly_map[eff_m]['won'] += 1

            if resolved_key == 'all' or (start_d <= eff_d <= end_d):
                b = per_sim_raw.setdefault(sid, {
                    'totalRuns': 0, 'completedRuns': 0, 'wonRuns': 0, 'lostRuns': 0,
                    'scoreSum': 0.0, 'bestScore': 0.0, 'durSum': 0.0, 'learners': set()
                })
                b['totalRuns'] += 1
                if is_comp:
                    b['completedRuns'] += 1
                    b['scoreSum'] += float(s.get('score') or 0)
                    b['durSum'] += float(s.get('timeTaken') or 0)
                    if is_won:
                        b['wonRuns'] += 1
                    else:
                        b['lostRuns'] += 1
                b['bestScore'] = max(b['bestScore'], float(s.get('score') or 0))
                if uname and uname != 'anonymous_trainee':
                    b['learners'].add(uname)
                matching_list.append((eff_ts, s, sid, cat))

        matching_list.sort(key=lambda x: x[0], reverse=True)
        recent_total = len(matching_list)
        start_idx = max(0, (page - 1) * limit)
        for _, doc, sid, cat in matching_list[start_idx:start_idx + limit]:
            recent_sessions.append({
                'sessionId': doc.get('sessionId', ''),
                'username': doc.get('username', ''),
                'simulatorId': sid,
                'title': sim_title_map.get(sid, sid.replace('-', ' ').title()),
                'category': cat,
                'mode': doc.get('mode', 'defense'),
                'difficulty': doc.get('difficulty', 'medium'),
                'score': doc.get('score', 0),
                'accuracy': doc.get('accuracy', 0),
                'timeTaken': doc.get('timeTaken', 0),
                'result': doc.get('result') or doc.get('status') or 'in-progress',
                'startedAt': doc.get('startedAt') or '',
                'endedAt': doc.get('endedAt') or '',
            })

    # Combine with catalog sims so least-used (0 runs) are always visible unless filtered out
    all_ids = list(sim_title_map.keys())
    for sid in per_sim_raw.keys():
        if sid not in sim_title_map:
            sim_title_map[sid] = sid.replace('-', ' ').title()
            all_ids.append(sid)

    rows = []
    cat_agg = {}
    all_learners = set()
    for sid in all_ids:
        cat = _sim_category(sid)
        if sim_f and sim_f != 'all' and sid.lower() != sim_f:
            continue
        if cat_f and cat_f != 'all' and cat != cat_f:
            continue
        b = per_sim_raw.get(sid, {'totalRuns': 0, 'completedRuns': 0, 'wonRuns': 0, 'lostRuns': 0, 'scoreSum': 0.0, 'bestScore': 0.0, 'durSum': 0.0, 'learners': set()})
        tot = b['totalRuns']
        comp = b['completedRuns']
        won = b['wonRuns']
        comp_rate = round((comp / tot) * 100, 1) if tot > 0 else 0.0
        win_rate = round((won / comp) * 100, 1) if comp > 0 else 0.0
        avg_sc = round(b['scoreSum'] / comp, 1) if comp > 0 else 0.0
        avg_dur = round(b['durSum'] / comp, 1) if comp > 0 else 0.0
        rm = ratings_map.get(sid, {'avg': 0.0, 'cnt': 0})
        all_learners |= b['learners']

        rows.append({
            'id': sid,
            'title': sim_title_map[sid],
            'category': cat,
            'totalRuns': tot,
            'completedRuns': comp,
            'inProgressRuns': max(0, tot - comp),
            'wonRuns': won,
            'lostRuns': b['lostRuns'],
            'completionRate': comp_rate,
            'winRate': win_rate,
            'uniqueLearners': len(b['learners']),
            'avgScore': avg_sc,
            'bestScore': round(b['bestScore'], 1),
            'avgDurationSec': avg_dur,
            'ratingAvg': rm['avg'],
            'ratingCount': rm['cnt'],
        })

        cb = cat_agg.setdefault(cat, {
            'category': cat, 'simulatorsCount': 0, 'totalRuns': 0,
            'completedRuns': 0, 'wonRuns': 0, 'scoreSum': 0.0, 'learners': set()
        })
        cb['simulatorsCount'] += 1
        cb['totalRuns'] += tot
        cb['completedRuns'] += comp
        cb['wonRuns'] += won
        cb['scoreSum'] += b['scoreSum']
        cb['learners'] |= b['learners']

    rows.sort(key=lambda x: (-x['totalRuns'], -x['completedRuns'], x['title']))
    most_used = rows[:5]
    least_used = sorted(rows, key=lambda x: (x['totalRuns'], x['completionRate'], x['title']))[:5]

    attack_categories = []
    for cb in cat_agg.values():
        t_runs = cb['totalRuns']
        c_runs = cb['completedRuns']
        attack_categories.append({
            'category': cb['category'],
            'simulatorsCount': cb['simulatorsCount'],
            'totalRuns': t_runs,
            'completedRuns': c_runs,
            'wonRuns': cb['wonRuns'],
            'completionRate': round((c_runs / t_runs) * 100, 1) if t_runs > 0 else 0.0,
            'winRate': round((cb['wonRuns'] / c_runs) * 100, 1) if c_runs > 0 else 0.0,
            'avgScore': round(cb['scoreSum'] / c_runs, 1) if c_runs > 0 else 0.0,
            'uniqueLearners': len(cb['learners']),
        })
    attack_categories.sort(key=lambda x: (-x['totalRuns'], x['category']))

    total_runs_all = sum(r['totalRuns'] for r in rows)
    total_comp_all = sum(r['completedRuns'] for r in rows)
    total_won_all = sum(r['wonRuns'] for r in rows)
    weighted_score_sum = sum(r['avgScore'] * r['completedRuns'] for r in rows)

    return {
        'success': True,
        'totalSimulations': len(rows),
        'totalCompletedSessions': total_comp_all,
        'dateWindow': {'range': resolved_key, 'start': start_d, 'end': end_d},
        'summary': {
            'totalCatalogSimulations': len(sim_meta),
            'totalSimulations': len(rows),
            'totalRuns': total_runs_all,
            'totalCompletedSessions': total_comp_all,
            'inProgressSessions': max(0, total_runs_all - total_comp_all),
            'wonSessions': total_won_all,
            'lostSessions': max(0, total_comp_all - total_won_all),
            'overallCompletionRate': round((total_comp_all / total_runs_all) * 100, 1) if total_runs_all > 0 else 0.0,
            'overallWinRate': round((total_won_all / total_comp_all) * 100, 1) if total_comp_all > 0 else 0.0,
            'avgScore': round(weighted_score_sum / total_comp_all, 1) if total_comp_all > 0 else 0.0,
            'uniqueLearners': len(all_learners),
        },
        'simulations': rows,
        'mostUsed': most_used,
        'leastUsed': least_used,
        'attackCategories': attack_categories,
        'charts': {
            'dailyUsage': [daily_map[d] for d in date_labels],
            'monthlyUsage': [monthly_map[mk] for mk in month_keys],
        },
        'recentSessions': recent_sessions,
        'pagination': {
            'page': page,
            'limit': limit,
            'total': recent_total,
            'totalPages': max(1, (recent_total + limit - 1) // limit),
        },
        'filters': {
            'simulators': [{'id': s['id'], 'title': s['title'], 'category': _sim_category(s['id'])} for s in sim_meta],
            'categories': sorted({c['category'] for c in attack_categories} | set(SIMULATOR_CATEGORY_MAP.values())),
        },
    }


def _norm_sim(doc):
    return doc.get('simulatorId') or doc.get('attackType') or doc.get('labId') or ''


# ============================================================
# 4. OVERVIEW PAYLOAD (All Modules Combined + Cached on DB)
# ============================================================
def build_overview_payload(db, sim_meta, range_key='30d', start_str='', end_str='', course_filter='', user_filter=''):
    expire_stale_payments(db)
    cache_key = ('overview', range_key, start_str, end_str, course_filter, user_filter)
    if db is not None:
        cached = _cache_get(cache_key)
        if cached is not None:
            return cached

    now = datetime.datetime.utcnow()
    resolved_key, start_dt, end_dt = resolve_date_window(range_key, start_str, end_str, now=now)
    start_iso = start_dt.isoformat()
    end_iso = end_dt.isoformat()
    start_d = start_dt.strftime('%Y-%m-%d')
    end_d = end_dt.strftime('%Y-%m-%d')

    # 1. User & Revenue & Simulation intelligence via MongoDB aggregations
    user_intel = _compute_user_intelligence(db, start_dt, end_dt, now, user_filter=user_filter)
    rev_intel = _compute_revenue_intelligence(db, start_dt, end_dt, now, course_filter=course_filter, user_filter=user_filter)
    sim_intel = build_simulations_analytics_payload(
        db, sim_meta, range_key=resolved_key, start_str=start_d, end_str=end_d,
        simulator_filter='all', user_filter=user_filter, page=1, limit=10
    )

    # 2. Inbox triage counts & lowest-rated simulator
    feedback_only = pending_feedback_only = contact_only = pending_contact_only = 0
    if db is not None:
        for row in db.contact_messages.aggregate([
            {'$project': {
                'mtype': {'$toLower': {'$ifNull': ['$type', 'contact']}},
                'st': {'$toLower': {'$ifNull': ['$status', 'new']}},
            }},
            {'$group': {
                '_id': '$mtype',
                'total': {'$sum': 1},
                'pending': {'$sum': {'$cond': [{'$eq': ['$st', 'new']}, 1, 0]}},
            }},
        ]):
            if row['_id'] == 'feedback':
                feedback_only = int(row['total'])
                pending_feedback_only = int(row['pending'])
            else:
                contact_only += int(row['total'])
                pending_contact_only += int(row['pending'])
    else:
        for m in get_in_memory_store().get('contact_messages', []):
            mt = (m.get('type') or 'contact').lower()
            is_new = (m.get('status') or 'new') == 'new'
            if mt == 'feedback':
                feedback_only += 1
                if is_new:
                    pending_feedback_only += 1
            else:
                contact_only += 1
                if is_new:
                    pending_contact_only += 1

    sim_title_map = {s['id']: s['title'] for s in sim_meta}
    lowest_rated_sim = None
    if db is not None:
        low_rows = list(db.ratings.aggregate([
            {'$match': {'targetType': 'simulator', 'hidden': {'$ne': True}}},
            {'$group': {'_id': '$targetId', 'avg': {'$avg': '$stars'}, 'cnt': {'$sum': 1}}},
            {'$sort': {'avg': 1, 'cnt': -1}},
            {'$limit': 1},
        ]))
        if low_rows:
            r0 = low_rows[0]
            lowest_rated_sim = {
                'id': r0['_id'],
                'title': sim_title_map.get(r0['_id'], r0['_id']),
                'ratingAvg': round(float(r0['avg']), 2),
                'ratingCount': int(r0['cnt']),
            }
    else:
        buckets = {}
        for r in get_in_memory_store().get('ratings', []):
            if r.get('targetType') == 'simulator' and not r.get('hidden'):
                buckets.setdefault(r.get('targetId'), []).append(r.get('stars', 0))
        if buckets:
            scored = sorted(
                [{'id': sid, 'title': sim_title_map.get(sid, sid), 'ratingAvg': round(sum(v) / len(v), 2), 'ratingCount': len(v)} for sid, v in buckets.items()],
                key=lambda x: (x['ratingAvg'], -x['ratingCount'])
            )
            lowest_rated_sim = scored[0]

    # 3. Learning & Course Enrollment Intelligence
    academy_docs, legacy_prog_docs = _extract_academy_progress_rows(db)
    learner_map = _compute_topic_completion_map(academy_docs, user_filter=user_filter, course_filter=course_filter)

    if db is not None:
        courses_list = list(db.courses.find({}, {'_id': 0, 'slug': 1, 'id': 1, 'title': 1, 'category': 1, 'level': 1, 'topicsCount': 1, 'chapters': 1})) or list(COURSES_40_DATA)
        purchases = list(db.purchases.find({}, {'_id': 0, 'username': 1, 'courseSlug': 1, 'level': 1, 'purchaseDate': 1, 'updatedAt': 1}))
        paid_by_course = {
            row['_id']: int(row['paidPaise']) // 100
            for row in db.payments.aggregate([
                {'$match': {'status': 'paid'}},
                {'$group': {'_id': '$courseSlug', 'paidPaise': {'$sum': '$amountPaise'}}},
            ])
        }
        q_agg = list(db.exercise_submissions.aggregate([
            {'$group': {
                '_id': {'c': '$chapterId', 'q': '$questionId'},
                'questionText': {'$first': '$questionText'},
                'total': {'$sum': 1},
                'correct': {'$sum': {'$cond': ['$isCorrect', 1, 0]}},
            }},
            {'$project': {
                'questionId': '$_id.q',
                'chapterId': '$_id.c',
                'questionText': 1,
                'totalAttempts': '$total',
                'correctRate': {
                    '$cond': [{'$gt': ['$total', 0]}, {'$round': [{'$multiply': [{'$divide': ['$correct', '$total']}, 100]}, 1]}, 0.0]
                },
            }},
            {'$sort': {'correctRate': 1, 'totalAttempts': -1}},
            {'$limit': 1},
        ]))
        most_missed = q_agg[0] if q_agg else None
        if most_missed:
            most_missed.pop('_id', None)
    else:
        store = get_in_memory_store()
        courses_list = store.get('courses') or list(COURSES_40_DATA)
        purchases = store.get('purchases', [])
        paid_by_course = {}
        for p in store.get('payments', []):
            if (p.get('status') or '').lower() == 'paid':
                paid_by_course[p.get('courseSlug')] = paid_by_course.get(p.get('courseSlug'), 0) + (int(p.get('amountPaise', 0)) // 100)
        q_buckets = {}
        for sub in store.get('exercise_submissions', []):
            qid = f"{sub.get('chapterId')}::{sub.get('questionId')}"
            b = q_buckets.setdefault(qid, {'questionId': sub.get('questionId'), 'chapterId': sub.get('chapterId'), 'questionText': sub.get('questionText') or str(sub.get('questionId')), 'total': 0, 'correct': 0})
            b['total'] += 1
            if sub.get('isCorrect'):
                b['correct'] += 1
        most_missed = None
        if q_buckets:
            cands = [{**{k: v for k, v in b.items() if k not in ('total', 'correct')}, 'totalAttempts': b['total'], 'correctRate': round((b['correct'] / b['total']) * 100, 1)} for b in q_buckets.values()]
            cands.sort(key=lambda x: (x['correctRate'], -x['totalAttempts']))
            most_missed = cands[0]

    enrolled_pairs = {(p.get('username'), p.get('courseSlug')) for p in purchases if p.get('username') and p.get('courseSlug')}
    for cid, l_list in learner_map.items():
        for entry in l_list:
            if entry.get('username'):
                enrolled_pairs.add((entry['username'], cid))
    total_enrollments = len(enrolled_pairs)

    used_course_ids = {p.get('courseId') for p in legacy_prog_docs if p.get('courseId')} | set(learner_map.keys()) | {p.get('courseSlug') for p in purchases if p.get('courseSlug')}
    courses_used = []
    courses_not_used = []
    course_stats = []
    for c in courses_list:
        cid = c.get('slug') or c.get('id')
        ctitle = c.get('title') or cid
        if cid in used_course_ids:
            courses_used.append(ctitle)
        else:
            courses_not_used.append(ctitle)

        ap_list = learner_map.get(cid, [])
        all_users = {p.get('username') for p in purchases if p.get('courseSlug') == cid and _in_window(p.get('purchaseDate') or p.get('updatedAt'), start_iso, end_iso)} | {x['username'] for x in ap_list if _in_window(x.get('updatedAt'), start_iso, end_iso)}
        if not all_users and (any(p.get('courseSlug') == cid for p in purchases) or ap_list):
            all_users = {p.get('username') for p in purchases if p.get('courseSlug') == cid} | {x['username'] for x in ap_list}
        avg_comp = round(sum(x['percent'] for x in ap_list) / len(ap_list), 1) if ap_list else 0.0
        course_stats.append({
            'slug': cid,
            'title': ctitle,
            'enrollments': len(all_users),
            'revenueInr': paid_by_course.get(cid, 0),
            'completionRate': avg_comp,
        })

    course_popularity = sorted(course_stats, key=lambda x: (-x['enrollments'], -x['revenueInr'], x['title']))[:8]
    course_completion_chart = sorted([x for x in course_stats if x['enrollments'] > 0 or x['completionRate'] > 0], key=lambda x: (-x['completionRate'], -x['enrollments']))[:8] or course_popularity[:8]

    # Chapter/Topic Drop-offs across academy + legacy progress
    topic_stats = {}
    for ap in academy_docs:
        comp = set(ap.get('completedTopics') or [])
        ch_map = ap.get('chapters') if isinstance(ap.get('chapters'), dict) else {}
        for tid in comp | set(ch_map.keys()):
            b = topic_stats.setdefault(tid, {'started': 0, 'completed': 0})
            b['started'] += 1
            if tid in comp:
                b['completed'] += 1
    for p in legacy_prog_docs:
        comp = set(p.get('completedChapters') or [])
        touched = set(comp)
        if p.get('chapterId'):
            touched.add(p['chapterId'])
        for cid in touched:
            b = topic_stats.setdefault(cid, {'started': 0, 'completed': 0})
            b['started'] += 1
            if cid in comp:
                b['completed'] += 1

    dropoffs = []
    for tid, counts in topic_stats.items():
        started = counts['started']
        completed = counts['completed']
        rate = round(((started - completed) / started) * 100, 1) if started > 0 else 0.0
        meta = TOPIC_META_MAP.get(tid, {'title': tid, 'courseTitle': ''})
        dropoffs.append({
            'chapterId': tid,
            'chapterTitle': meta['title'],
            'courseTitle': meta['courseTitle'],
            'started': started,
            'completed': completed,
            'dropOffRate': rate,
        })
    dropoffs.sort(key=lambda x: (-x['dropOffRate'], -x['started']))

    # Used vs not-used simulations across ALL recorded history (from sim_intel catalog breakdown or all-time runs)
    all_time_sims = build_simulations_analytics_payload(db, sim_meta, range_key='all', page=1, limit=5)
    sims_used = [s['title'] for s in all_time_sims['simulations'] if s['totalRuns'] > 0]
    sims_not_used = [s['title'] for s in all_time_sims['simulations'] if s['totalRuns'] == 0]

    # Today/week simulation counts
    today_prefix = now.strftime('%Y-%m-%d')
    week_ago_prefix = (now - datetime.timedelta(days=7)).strftime('%Y-%m-%d')
    if db is not None:
        end_d_expr = _mongo_date_slice('endedAt', 10)
        sim_tw = list(db.sessions.aggregate([
            {'$match': {'endedAt': {'$ne': None}}},
            {'$project': {'ed': end_d_expr}},
            {'$group': {
                '_id': None,
                'total': {'$sum': 1},
                'today': {'$sum': {'$cond': [{'$eq': ['$ed', today_prefix]}, 1, 0]}},
                'week': {'$sum': {'$cond': [{'$gte': ['$ed', week_ago_prefix]}, 1, 0]}},
            }},
        ]))
        tw_row = sim_tw[0] if sim_tw else {}
        total_sims_comp = int(tw_row.get('total') or 0)
        sims_today = int(tw_row.get('today') or 0)
        sims_week = int(tw_row.get('week') or 0)
    else:
        raw_sess = get_in_memory_store().get('sessions', {})
        comp_s = [s for s in (raw_sess.values() if isinstance(raw_sess, dict) else raw_sess) if s.get('endedAt')]
        total_sims_comp = len(comp_s)
        sims_today = sum(1 for s in comp_s if str(s.get('endedAt') or '').startswith(today_prefix))
        sims_week = sum(1 for s in comp_s if str(s.get('endedAt') or '')[:10] >= week_ago_prefix)

    # Bounded activity feed (top 40)
    activity_payload = build_activity_feed_payload(db, sim_meta, page=1, limit=40)

    # Identify real data gaps transparently (never fabricate!)
    sec_count = db.security_events.count_documents({}) if db is not None else len(get_in_memory_store().get('security_events', []))
    quiz_count = db.exercise_submissions.count_documents({}) if db is not None else len(get_in_memory_store().get('exercise_submissions', []))
    telemetry_gaps = []
    if rev_intel['metrics']['refundedPayments'] == 0:
        telemetry_gaps.append({
            'area': 'Refund Analytics',
            'status': 'no_records',
            'message': rev_intel['refundAnalytics']['note'],
        })
    if quiz_count == 0:
        telemetry_gaps.append({
            'area': 'Quiz Performance',
            'status': 'no_records',
            'message': '0 exercise/quiz submissions stored yet; accuracy populates once learners submit quizzes.',
        })
    if sec_count == 0:
        telemetry_gaps.append({
            'area': 'Security Telemetry',
            'status': 'no_records',
            'message': '0 security events recorded yet (failed logins, 2FA/password changes, and unauthorized admin probes log from now onward).',
        })

    payload = {
        'success': True,
        'dateWindow': {'range': resolved_key, 'start': start_d, 'end': end_d},
        'stats': {
            **user_intel['metrics'],
            **rev_intel['metrics'],
            'totalSimulationsCompleted': total_sims_comp,
            'simulationsCompletedToday': sims_today,
            'simulationsCompletedWeek': sims_week,
            'simulationsCompletionRate': sim_intel['summary']['overallCompletionRate'],
            'totalCourses': len(courses_list),
            'totalEnrollments': total_enrollments,
            'pendingFeedbackCount': pending_feedback_only + pending_contact_only,
            'pendingFeedbackOnlyCount': pending_feedback_only,
            'totalFeedbackOnlyCount': feedback_only,
            'pendingContactOnlyCount': pending_contact_only,
            'totalContactOnlyCount': contact_only,
            'simulationsUsedCount': len(sims_used),
            'simulationsNotUsedCount': len(sims_not_used),
            'simulationsUsedList': sims_used,
            'simulationsNotUsedList': sims_not_used,
            'lowestRatedSimulator': lowest_rated_sim,
            'coursesUsedCount': len(courses_used),
            'coursesNotUsedCount': len(courses_not_used),
            'coursesUsedList': courses_used,
            'coursesNotUsedList': courses_not_used,
            'securityEventsCount': sec_count,
        },
        'refundAnalytics': rev_intel['refundAnalytics'],
        'charts': {
            **user_intel['charts'],
            **rev_intel['charts'],
            'coursePopularity': course_popularity,
            'simulationUsage': [
                {'id': s['id'], 'title': s['title'], 'runs': s['totalRuns'], 'avgScore': s['avgScore']}
                for s in sim_intel['simulations']
            ],
            'attackCategories': sim_intel['attackCategories'],
            'courseCompletionRates': course_completion_chart,
        },
        'activityFeed': activity_payload['events'],
        'learningInsights': {
            'chapterDropoffs': dropoffs[:10],
            'mostMissedQuestion': most_missed,
        },
        'telemetryGaps': telemetry_gaps,
        'filters': {
            'courses': [
                {'slug': s, 'title': m.get('title', s)}
                for s, m in sorted(ALL_40_METADATA.items(), key=lambda kv: kv[1].get('title', kv[0]))
            ]
        },
    }
    if db is not None:
        _cache_set(cache_key, payload)
    return payload


# ============================================================
# 5. COURSE & LEARNING INTELLIGENCE
# ============================================================
def build_courses_analytics_payload(db, sim_meta, category_filter='ALL'):
    academy_docs, _ = _extract_academy_progress_rows(db)
    learner_map = _compute_topic_completion_map(academy_docs)

    if db is not None:
        courses_list = list(db.courses.find({}, {'_id': 0, 'slug': 1, 'id': 1, 'title': 1, 'category': 1, 'level': 1, 'topicsCount': 1})) or list(COURSES_40_DATA)
        purchases = list(db.purchases.find({}, {'_id': 0, 'username': 1, 'courseSlug': 1}))
        paid_rev = {
            r['_id']: int(r['paidPaise']) // 100
            for r in db.payments.aggregate([
                {'$match': {'status': 'paid'}},
                {'$group': {'_id': '$courseSlug', 'paidPaise': {'$sum': '$amountPaise'}}},
            ])
        }
        quiz_by_ch = list(db.exercise_submissions.aggregate([
            {'$group': {'_id': '$chapterId', 'total': {'$sum': 1}, 'correct': {'$sum': {'$cond': ['$isCorrect', 1, 0]}}}}
        ]))
        ratings_agg = {
            r['_id']: {'avg': round(float(r['avg'] or 0), 2), 'cnt': int(r['cnt'] or 0)}
            for r in db.ratings.aggregate([
                {'$match': {'targetType': 'course', 'hidden': {'$ne': True}}},
                {'$group': {'_id': '$targetId', 'avg': {'$avg': '$stars'}, 'cnt': {'$sum': 1}}},
            ])
        }
    else:
        store = get_in_memory_store()
        courses_list = store.get('courses') or list(COURSES_40_DATA)
        purchases = store.get('purchases', [])
        paid_rev = {}
        for p in store.get('payments', []):
            if (p.get('status') or '').lower() == 'paid':
                paid_rev[p.get('courseSlug')] = paid_rev.get(p.get('courseSlug'), 0) + (int(p.get('amountPaise', 0)) // 100)
        q_tmp = {}
        for s in store.get('exercise_submissions', []):
            b = q_tmp.setdefault(s.get('chapterId') or '', {'_id': s.get('chapterId') or '', 'total': 0, 'correct': 0})
            b['total'] += 1
            if s.get('isCorrect'):
                b['correct'] += 1
        quiz_by_ch = list(q_tmp.values())
        r_tmp = {}
        for r in store.get('ratings', []):
            if r.get('targetType') == 'course' and not r.get('hidden'):
                r_tmp.setdefault(r.get('targetId'), []).append(int(r.get('stars') or 0))
        ratings_agg = {cid: {'avg': round(sum(v) / len(v), 2), 'cnt': len(v)} for cid, v in r_tmp.items()}

    quiz_by_course = {}
    for row in quiz_by_ch:
        cid = TOPIC_COURSE_MAP.get(row['_id'])
        if not cid:
            continue
        qb = quiz_by_course.setdefault(cid, {'total': 0, 'correct': 0})
        qb['total'] += int(row['total'])
        qb['correct'] += int(row['correct'])

    courses_out = []
    for c in courses_list:
        slug = c.get('slug') or c.get('id')
        cat = c.get('category', 'General')
        if category_filter and category_filter != 'ALL' and cat != category_filter:
            continue
        title = c.get('title') or slug
        course_purchases = [p for p in purchases if p.get('courseSlug') == slug]
        learners = learner_map.get(slug, [])
        enrolled_usernames = {p.get('username') for p in course_purchases if p.get('username')} | {l['username'] for l in learners if l['username']}
        avg_comp = round(sum(l['percent'] for l in learners) / len(learners), 1) if learners else 0.0
        comp_count = sum(1 for l in learners if l['completed'])
        qb = quiz_by_course.get(slug, {'total': 0, 'correct': 0})
        quiz_acc = round((qb['correct'] / qb['total']) * 100, 1) if qb['total'] > 0 else 0.0
        ra = ratings_agg.get(slug, {'avg': 0.0, 'cnt': 0})

        courses_out.append({
            'slug': slug,
            'title': title,
            'category': cat,
            'level': c.get('level', 'Beginner'),
            'topicsCount': c.get('topicsCount', 45),
            'enrollments': len(enrolled_usernames),
            'paidLevelsCount': len(course_purchases),
            'revenueInr': paid_rev.get(slug, 0),
            'learnersActive': len(learners),
            'completedCount': comp_count,
            'completionPercent': avg_comp,
            'quizAttempts': qb['total'],
            'quizAccuracy': quiz_acc,
            'ratingAvg': ra['avg'],
            'ratingCount': ra['cnt'],
        })

    most_popular = sorted(courses_out, key=lambda x: (-x['enrollments'], -x['revenueInr'], -x['completionPercent'], x['title']))[:5]
    least_popular = sorted(courses_out, key=lambda x: (x['enrollments'], x['completionPercent'], x['title']))[:5]

    return {
        'success': True,
        'totalCourses': len(courses_out),
        'courses': courses_out,
        'mostPopular': most_popular,
        'leastPopular': least_popular,
    }


def build_course_detail_analytics(db, sim_meta, slug):
    norm_slug = _norm_course_slug(slug)
    meta = ALL_40_METADATA.get(norm_slug)
    if not meta:
        return None

    academy_docs, _ = _extract_academy_progress_rows(db)
    academy_prog = [
        ap for ap in academy_docs
        if _norm_course_slug(ap.get('academyId') or ap.get('courseId') or '') == norm_slug
    ]
    course_topics = [t for t in ALL_40_TOPICS if t.get('academyId') == norm_slug]
    topic_ids = list({t['id'] for t in course_topics})

    if db is not None:
        purchases = list(db.purchases.find({'courseSlug': norm_slug}, {'_id': 0}))
        payments = list(db.payments.find({'courseSlug': norm_slug}, {'_id': 0}))
        exercise_subs = list(db.exercise_submissions.find({'chapterId': {'$in': topic_ids}}, {'_id': 0, 'chapterId': 1, 'isCorrect': 1}))
    else:
        store = get_in_memory_store()
        purchases = [p for p in store.get('purchases', []) if p.get('courseSlug') == norm_slug]
        payments = [p for p in store.get('payments', []) if p.get('courseSlug') == norm_slug]
        tset = set(topic_ids)
        exercise_subs = [s for s in store.get('exercise_submissions', []) if s.get('chapterId') in tset]

    levels_summary = []
    for lvl in ('beginner', 'intermediate', 'advanced'):
        lvl_purchases = [p for p in purchases if p.get('level') == lvl]
        lvl_paid = [p for p in payments if p.get('level') == lvl and (p.get('status') or '').lower() == 'paid']
        lvl_rev = sum(int(p.get('amountPaise', 0)) // 100 for p in lvl_paid)
        lvl_topic_ids = {t['id'] for t in course_topics if t.get('level') == lvl}
        pcts = []
        for ap in academy_prog:
            ch = ap.get('chapters') if isinstance(ap.get('chapters'), dict) else {}
            comp = set(ap.get('completedTopics') or [])
            done = 0
            for tid in lvl_topic_ids:
                if tid in comp:
                    done += 4
                elif tid in ch and isinstance(ch[tid], dict):
                    done += sum(1 for k in ('learn', 'exercises', 'practical', 'simulator') if ch[tid].get(k))
            if lvl_topic_ids:
                pcts.append(round((done / (len(lvl_topic_ids) * 4)) * 100, 1))
        levels_summary.append({
            'level': lvl,
            'purchases': len(lvl_purchases),
            'revenueInr': lvl_rev,
            'avgCompletionPercent': round(sum(pcts) / len(pcts), 1) if pcts else 0.0,
        })

    topic_breakdown = []
    for t in course_topics:
        tid = t['id']
        started = completed = 0
        for ap in academy_prog:
            comp = set(ap.get('completedTopics') or [])
            ch = ap.get('chapters') if isinstance(ap.get('chapters'), dict) else {}
            if tid in comp or tid in ch:
                started += 1
                if tid in comp:
                    completed += 1
        drop_rate = round(((started - completed) / started) * 100, 1) if started > 0 else 0.0
        t_subs = [s for s in exercise_subs if s.get('chapterId') == tid]
        t_acc = round((sum(1 for s in t_subs if s.get('isCorrect')) / len(t_subs)) * 100, 1) if t_subs else 0.0
        topic_breakdown.append({
            'id': tid,
            'title': t['title'],
            'level': t['level'],
            'mode': t['mode'],
            'order': t['order'],
            'startedCount': started,
            'completedCount': completed,
            'dropOffRate': drop_rate,
            'quizAttempts': len(t_subs),
            'quizAccuracy': t_acc,
        })

    recent_enrollments = [
        {
            'username': p.get('username'),
            'level': p.get('level'),
            'purchaseDate': p.get('purchaseDate'),
            'expiryDate': p.get('expiryDate'),
            'status': p.get('status', 'active'),
        }
        for p in sorted(purchases, key=lambda x: x.get('purchaseDate') or '', reverse=True)[:20]
    ]

    return {
        'success': True,
        'course': {
            'slug': norm_slug,
            'title': meta.get('title'),
            'category': meta.get('category'),
            'subtitle': meta.get('subtitle'),
            'bookReferences': meta.get('bookReferences', []),
            'topicsCount': len(course_topics),
            'enrollments': len({p.get('username') for p in purchases if p.get('username')} | {a.get('username') for a in academy_prog if a.get('username')}),
            'totalRevenueInr': sum(int(p.get('amountPaise', 0)) // 100 for p in payments if (p.get('status') or '').lower() == 'paid'),
            'quizAttempts': len(exercise_subs),
            'quizAccuracy': round((sum(1 for s in exercise_subs if s.get('isCorrect')) / len(exercise_subs)) * 100, 1) if exercise_subs else 0.0,
        },
        'levelsSummary': levels_summary,
        'topics': topic_breakdown,
        'recentEnrollments': recent_enrollments,
    }


def build_learning_analytics_payload(db, sim_meta, range_key='all', start_str='', end_str='', course_filter='all', user_filter='', page=1, limit=15):
    now = datetime.datetime.utcnow()
    resolved_key, start_dt, end_dt = resolve_date_window(range_key, start_str, end_str, now=now)
    start_d = start_dt.strftime('%Y-%m-%d')
    end_d = end_dt.strftime('%Y-%m-%d')
    cf = _norm_course_slug(course_filter)
    uf = (user_filter or '').strip()

    academy_docs, legacy_prog_docs = _extract_academy_progress_rows(db)
    learner_map = _compute_topic_completion_map(academy_docs, user_filter=uf, course_filter=cf)

    # Filter progress by date window only when explicit date range != 'all'
    if resolved_key != 'all':
        academy_docs = [a for a in academy_docs if _in_window(a.get('updatedAt') or a.get('lastUpdated'), start_d, end_d)]
        legacy_prog_docs = [p for p in legacy_prog_docs if _in_window(p.get('updatedAt') or p.get('lastUpdated'), start_d, end_d)]

    # 1. Exercise / Quiz aggregation via MongoDB
    allowed_tids = [t['id'] for t in ALL_40_TOPICS if cf in ('', 'all') or t['academyId'] == cf]
    if db is not None:
        q_match = {}
        if cf and cf != 'all':
            q_match['chapterId'] = {'$in': allowed_tids}
        if uf:
            q_match['username'] = {'$regex': re.escape(uf), '$options': 'i'}

        q_agg_pipe = [{'$match': q_match}] if q_match else []
        if resolved_key != 'all':
            q_agg_pipe.append({'$addFields': {'cd': _mongo_date_slice('createdAt', 10)}})
            q_agg_pipe.append({'$match': {'cd': {'$gte': start_d, '$lte': end_d}}})
        q_agg_pipe.append({
            '$facet': {
                'totals': [
                    {'$group': {'_id': None, 'total': {'$sum': 1}, 'correct': {'$sum': {'$cond': ['$isCorrect', 1, 0]}}}}
                ],
                'hardest': [
                    {'$group': {
                        '_id': {'c': '$chapterId', 'q': '$questionId'},
                        'questionText': {'$first': '$questionText'},
                        'attempts': {'$sum': 1},
                        'correct': {'$sum': {'$cond': ['$isCorrect', 1, 0]}},
                    }},
                    {'$project': {
                        '_id': 0,
                        'questionId': '$_id.q',
                        'topicId': '$_id.c',
                        'questionText': 1,
                        'attempts': 1,
                        'correct': 1,
                        'accuracyPercent': {'$cond': [{'$gt': ['$attempts', 0]}, {'$round': [{'$multiply': [{'$divide': ['$correct', '$attempts']}, 100]}, 1]}, 0.0]},
                    }},
                    {'$sort': {'accuracyPercent': 1, 'attempts': -1}},
                    {'$limit': 15},
                ],
                'byUser': [
                    {'$group': {'_id': '$username', 'attempts': {'$sum': 1}, 'correct': {'$sum': {'$cond': ['$isCorrect', 1, 0]}}}}
                ],
            }
        })
        q_res = list(db.exercise_submissions.aggregate(q_agg_pipe))
        q_facet = q_res[0] if q_res else {}
        t_row = (q_facet.get('totals') or [{}])[0]
        total_subs = int(t_row.get('total') or 0)
        correct_subs = int(t_row.get('correct') or 0)
        hardest_questions = []
        for hq in q_facet.get('hardest', []):
            meta = TOPIC_META_MAP.get(hq.get('topicId'), {})
            hardest_questions.append({
                **hq,
                'topicTitle': meta.get('title', hq.get('topicId')),
                'courseSlug': meta.get('courseSlug', ''),
            })
        quiz_by_user = {r['_id']: {'attempts': int(r['attempts']), 'correct': int(r['correct'])} for r in q_facet.get('byUser', []) if r.get('_id')}
        courses_list = list(db.courses.find({}, {'_id': 0, 'slug': 1, 'id': 1, 'title': 1, 'category': 1})) or list(COURSES_40_DATA)
        streaks = [int(u.get('streakDays') or 0) for u in db.users.find({'disabled': {'$ne': True}}, {'_id': 0, 'streakDays': 1})]
        purchases = list(db.purchases.find({'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}, {'_id': 0, 'username': 1, 'courseSlug': 1, 'purchaseDate': 1}))
        user_docs = {
            u['username']: u
            for u in db.users.find({'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}, {'_id': 0, 'username': 1, 'fullname': 1, 'email': 1, 'streakDays': 1, 'lastLoginDate': 1, 'updatedAt': 1})
        }
    else:
        store = get_in_memory_store()
        subs = store.get('exercise_submissions', [])
        allowed_set = set(allowed_tids)
        filtered_subs = [
            s for s in subs
            if (cf in ('', 'all') or s.get('chapterId') in allowed_set)
            and (not uf or uf.lower() in (s.get('username') or '').lower())
            and (resolved_key == 'all' or _in_window(s.get('createdAt'), start_d, end_d))
        ]
        total_subs = len(filtered_subs)
        correct_subs = sum(1 for s in filtered_subs if s.get('isCorrect'))
        q_map = {}
        quiz_by_user = {}
        for sub in filtered_subs:
            key = f"{sub.get('chapterId')}::{sub.get('questionId')}"
            meta = TOPIC_META_MAP.get(sub.get('chapterId'), {})
            b = q_map.setdefault(key, {'questionId': sub.get('questionId'), 'topicId': sub.get('chapterId'), 'topicTitle': meta.get('title', sub.get('chapterId')), 'courseSlug': meta.get('courseSlug', ''), 'questionText': sub.get('questionText') or str(sub.get('questionId')), 'attempts': 0, 'correct': 0})
            b['attempts'] += 1
            if sub.get('isCorrect'):
                b['correct'] += 1
            un = sub.get('username')
            if un:
                ub = quiz_by_user.setdefault(un, {'attempts': 0, 'correct': 0})
                ub['attempts'] += 1
                if sub.get('isCorrect'):
                    ub['correct'] += 1
        hardest_questions = sorted(
            [{**b, 'accuracyPercent': round((b['correct'] / b['attempts']) * 100, 1) if b['attempts'] > 0 else 0.0} for b in q_map.values()],
            key=lambda x: (x['accuracyPercent'], -x['attempts'])
        )[:15]
        courses_list = store.get('courses') or list(COURSES_40_DATA)
        streaks = [int(u.get('streakDays') or 0) for u in store.get('users', []) if not u.get('disabled')]
        purchases = [p for p in store.get('purchases', []) if not uf or uf.lower() in (p.get('username') or '').lower()]
        user_docs = {u['username']: u for u in store.get('users', []) if not uf or uf.lower() in (u.get('username') or '').lower()}

    overall_quiz_accuracy = round((correct_subs / total_subs) * 100, 1) if total_subs > 0 else 0.0

    # 2. Topic Drop-offs filtered cleanly
    topic_stats = {}
    for ap in academy_docs:
        aid = _norm_course_slug(ap.get('academyId') or ap.get('courseId') or '')
        uname = ap.get('username') or ''
        if cf and cf != 'all' and aid != cf:
            continue
        if uf and uf.lower() not in uname.lower():
            continue
        comp = set(ap.get('completedTopics') or [])
        ch_map = ap.get('chapters') if isinstance(ap.get('chapters'), dict) else {}
        for tid in comp | set(ch_map.keys()):
            b = topic_stats.setdefault(tid, {'started': 0, 'completed': 0})
            b['started'] += 1
            if tid in comp:
                b['completed'] += 1
    for p in legacy_prog_docs:
        cid_course = _norm_course_slug(p.get('courseId') or '')
        uname = p.get('username') or ''
        if cf and cf != 'all' and cid_course != cf:
            continue
        if uf and uf.lower() not in uname.lower():
            continue
        comp = set(p.get('completedChapters') or [])
        touched = set(comp)
        if p.get('chapterId'):
            touched.add(p['chapterId'])
        for chid in touched:
            b = topic_stats.setdefault(chid, {'started': 0, 'completed': 0})
            b['started'] += 1
            if chid in comp:
                b['completed'] += 1

    dropoffs = []
    for tid, counts in topic_stats.items():
        meta = TOPIC_META_MAP.get(tid, {})
        started = counts['started']
        completed = counts['completed']
        drop_rate = round(((started - completed) / started) * 100, 1) if started > 0 else 0.0
        dropoffs.append({
            'topicId': tid,
            'topicTitle': meta.get('title', tid),
            'courseTitle': meta.get('courseTitle', ''),
            'started': started,
            'completed': completed,
            'dropOffRate': drop_rate,
        })
    dropoffs.sort(key=lambda x: (-x['dropOffRate'], -x['started']))

    # 3. Category mastery & Student Learning Progress
    cat_summary = {}
    for c in courses_list:
        cat = c.get('category', 'General')
        slug = c.get('slug') or c.get('id')
        b = cat_summary.setdefault(cat, {'category': cat, 'courses': 0, 'learners': 0, 'pctSum': 0.0})
        b['courses'] += 1
        ls = learner_map.get(slug, [])
        b['learners'] += len(ls)
        b['pctSum'] += sum(x['percent'] for x in ls)

    categories_out = [
        {
            'category': v['category'],
            'courses': v['courses'],
            'learners': v['learners'],
            'avgCompletionPercent': round(v['pctSum'] / v['learners'], 1) if v['learners'] > 0 else 0.0,
        }
        for v in cat_summary.values()
    ]

    # Per-Student Learning Progress aggregation
    students_map = {}
    for cid, entries in learner_map.items():
        for e in entries:
            un = e['username']
            sb = students_map.setdefault(un, {
                'username': un, 'purchasedSlugs': set(), 'startedCourses': 0,
                'completedCourses': 0, 'completedTopics': 0, 'pctList': [], 'lastActivity': '', 'topCourse': ''
            })
            sb['startedCourses'] += 1
            if e['completed']:
                sb['completedCourses'] += 1
            sb['completedTopics'] += e['completedTopics']
            sb['pctList'].append(e['percent'])
            if e['updatedAt'] > sb['lastActivity']:
                sb['lastActivity'] = e['updatedAt']
                sb['topCourse'] = ALL_40_METADATA.get(cid, {}).get('title', cid)

    for pur in purchases:
        un = pur.get('username')
        cslug = pur.get('courseSlug')
        if not un or not cslug:
            continue
        if cf and cf != 'all' and cslug != cf:
            continue
        sb = students_map.setdefault(un, {
            'username': un, 'purchasedSlugs': set(), 'startedCourses': 0,
            'completedCourses': 0, 'completedTopics': 0, 'pctList': [], 'lastActivity': '', 'topCourse': ''
        })
        sb['purchasedSlugs'].add(cslug)
        if not sb['topCourse']:
            sb['topCourse'] = ALL_40_METADATA.get(cslug, {}).get('title', cslug)
        pdate = str(pur.get('purchaseDate') or '')
        if pdate > sb['lastActivity']:
            sb['lastActivity'] = pdate

    student_rows = []
    for un, sb in students_map.items():
        uinfo = user_docs.get(un, {})
        qb = quiz_by_user.get(un, {'attempts': 0, 'correct': 0})
        avg_pct = round(sum(sb['pctList']) / len(sb['pctList']), 1) if sb['pctList'] else 0.0
        q_acc = round((qb['correct'] / qb['attempts']) * 100, 1) if qb['attempts'] > 0 else 0.0
        student_rows.append({
            'username': un,
            'fullname': uinfo.get('fullname') or un,
            'email': uinfo.get('email') or '',
            'enrolledCourses': len(sb['purchasedSlugs']),
            'startedCourses': sb['startedCourses'],
            'completedCourses': sb['completedCourses'],
            'completedTopics': sb['completedTopics'],
            'avgCompletionPercent': avg_pct,
            'quizAttempts': qb['attempts'],
            'quizAccuracy': q_acc,
            'streakDays': int(uinfo.get('streakDays') or 0),
            'topCourse': sb['topCourse'],
            'lastActivity': sb['lastActivity'] or uinfo.get('updatedAt') or uinfo.get('lastLoginDate') or '',
        })
    student_rows.sort(key=lambda x: (-x['avgCompletionPercent'], -x['completedTopics'], -x['enrolledCourses'], x['username']))

    total_students = len(student_rows)
    total_pages = max(1, (total_students + limit - 1) // limit)
    safe_page = min(max(1, page), total_pages)
    start_i = (safe_page - 1) * limit

    return {
        'success': True,
        'dateWindow': {'range': resolved_key, 'start': start_d, 'end': end_d},
        'summary': {
            'totalQuizAttempts': total_subs,
            'overallQuizAccuracy': overall_quiz_accuracy,
            'activeTopicLearners': sum(len(v) for v in learner_map.values()),
            'uniqueTrackedLearners': total_students,
            'avgStreakDays': round(sum(streaks) / len(streaks), 1) if streaks else 0.0,
            'maxStreakDays': max(streaks) if streaks else 0,
        },
        'hardestQuestions': hardest_questions,
        'topicDropoffs': dropoffs[:25],
        'categoryMastery': categories_out,
        'studentProgress': student_rows[start_i:start_i + limit],
        'studentPagination': {
            'page': safe_page,
            'limit': limit,
            'total': total_students,
            'totalPages': total_pages,
        },
        'filters': {
            'courses': [
                {'slug': s, 'title': m.get('title', s)}
                for s, m in sorted(ALL_40_METADATA.items(), key=lambda kv: kv[1].get('title', kv[0]))
            ]
        },
    }


# ============================================================
# 6. UNIFIED ACTIVITY & SECURITY MONITORING (Paginated)
# ============================================================
def build_activity_feed_payload(
    db,
    sim_meta,
    event_type='all',
    user_filter='',
    severity_filter='all',
    date_from='',
    date_to='',
    q='',
    page=1,
    limit=25,
):
    et = (event_type or 'all').strip().lower()
    uf = (user_filter or '').strip()
    sev_f = (severity_filter or 'all').strip().lower()
    q_low = (q or '').strip().lower()

    types_to_fetch = (
        {'signup', 'payment', 'enrollment', 'session', 'feedback', 'admin', 'security'}
        if et in ('', 'all')
        else {et}
    )

    per_source_cap = min(300, max(50, page * limit + 30)) if db is not None else 500
    feed = []
    if 'payment' in types_to_fetch:
        expire_stale_payments(db)

    def _u_query():
        if not uf:
            return {}
        return {'$or': [{'username': {'$regex': re.escape(uf), '$options': 'i'}}, {'email': {'$regex': re.escape(uf), '$options': 'i'}}]}

    if db is not None:
        if 'signup' in types_to_fetch:
            for u in db.users.find(_u_query(), {'_id': 0, 'username': 1, 'email': 1, 'createdAt': 1}).sort('createdAt', -1).limit(per_source_cap):
                ts = str(u.get('createdAt') or '')
                if ts:
                    feed.append({
                        'type': 'signup',
                        'severity': 'info',
                        'username': u.get('username', ''),
                        'title': f"New user @{u.get('username')}",
                        'subtitle': u.get('email', ''),
                        'timestamp': ts,
                    })
        if 'payment' in types_to_fetch:
            pm = {'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}
            for pay in db.payments.find(pm, {'_id': 0, 'status': 1, 'priceInr': 1, 'amountPaise': 1, 'username': 1, 'courseSlug': 1, 'level': 1, 'orderId': 1, 'verifiedAt': 1, 'createdAt': 1}).sort('createdAt', -1).limit(per_source_cap):
                ts = str(pay.get('verifiedAt') or pay.get('createdAt') or '')
                if ts:
                    st = (pay.get('status') or 'created').lower()
                    st_word = {'paid': 'SUCCESS', 'processing': 'PROCESSING (HOLD)', 'failed': 'FAILED', 'refunded': 'REFUNDED'}.get(st, 'AWAITING (<5M)')
                    amt = pay.get('priceInr') or (int(pay.get('amountPaise', 0)) // 100)
                    c_title = ALL_40_METADATA.get(pay.get('courseSlug'), {}).get('title', pay.get('courseSlug'))
                    feed.append({
                        'type': 'payment',
                        'status': st,
                        'severity': 'warning' if st == 'failed' else 'info',
                        'username': pay.get('username', ''),
                        'title': f"Payment {st_word}: ₹{amt} from @{pay.get('username')}",
                        'subtitle': f"{c_title} ({pay.get('level')}) · {pay.get('orderId')}",
                        'timestamp': ts,
                    })
        if 'enrollment' in types_to_fetch:
            em = {'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}
            for pur in db.purchases.find(em, {'_id': 0, 'username': 1, 'courseSlug': 1, 'level': 1, 'purchaseDate': 1, 'updatedAt': 1}).sort('purchaseDate', -1).limit(per_source_cap):
                ts = str(pur.get('purchaseDate') or pur.get('updatedAt') or '')
                if ts:
                    c_title = ALL_40_METADATA.get(pur.get('courseSlug'), {}).get('title', pur.get('courseSlug'))
                    feed.append({
                        'type': 'enrollment',
                        'severity': 'info',
                        'username': pur.get('username', ''),
                        'title': f"Enrolled @{pur.get('username')} in {c_title}",
                        'subtitle': f"Level: {(pur.get('level') or '').title()} · 120-day access",
                        'timestamp': ts,
                    })
        if 'session' in types_to_fetch:
            sm = {'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}
            for s in db.sessions.find(sm, {'_id': 0, 'username': 1, 'simulatorId': 1, 'attackType': 1, 'labId': 1, 'score': 1, 'result': 1, 'status': 1, 'endedAt': 1, 'startedAt': 1}).sort('startedAt', -1).limit(per_source_cap):
                ts = str(s.get('endedAt') or s.get('startedAt') or '')
                if ts:
                    sid = _norm_sim(s) or 'simulator'
                    st_word = 'completed' if s.get('endedAt') else 'started'
                    feed.append({
                        'type': 'session',
                        'severity': 'info',
                        'username': s.get('username', ''),
                        'title': f"@{s.get('username')} {st_word} {sid}",
                        'subtitle': f"Score: {s.get('score', 0)} · Result: {s.get('result') or s.get('status') or 'in-progress'}",
                        'timestamp': ts,
                    })
        if 'feedback' in types_to_fetch:
            for m in db.contact_messages.find({}, {'_id': 0, 'type': 1, 'subject': 1, 'name': 1, 'email': 1, 'status': 1, 'createdAt': 1}).sort('createdAt', -1).limit(per_source_cap):
                ts = str(m.get('createdAt') or '')
                if ts:
                    feed.append({
                        'type': 'feedback',
                        'severity': 'info',
                        'username': m.get('name', ''),
                        'title': f"{(m.get('type') or 'contact').title()}: {m.get('subject') or 'Message'}",
                        'subtitle': f"From {m.get('name', 'Visitor')} ({m.get('email', '')})",
                        'timestamp': ts,
                    })
        if 'admin' in types_to_fetch:
            am = {'$or': [{'adminUsername': {'$regex': re.escape(uf), '$options': 'i'}}, {'targetId': {'$regex': re.escape(uf), '$options': 'i'}}]} if uf else {}
            for lg in db.admin_audit_log.find(am, {'_id': 0}).sort('timestamp', -1).limit(per_source_cap):
                ts = str(lg.get('timestamp') or '')
                if ts:
                    feed.append({
                        'type': 'admin',
                        'severity': 'medium',
                        'username': lg.get('adminUsername', ''),
                        'title': f"Admin @{lg.get('adminUsername')}: {lg.get('action')}",
                        'subtitle': f"{lg.get('targetType')} {lg.get('targetId')} · {lg.get('reason') or ''}".strip(' ·'),
                        'timestamp': ts,
                    })
        if 'security' in types_to_fetch:
            secm = {'username': {'$regex': re.escape(uf), '$options': 'i'}} if uf else {}
            for ev in db.security_events.find(secm, {'_id': 0}).sort('timestamp', -1).limit(per_source_cap):
                ts = str(ev.get('timestamp') or '')
                if ts:
                    feed.append({
                        'type': 'security',
                        'severity': ev.get('severity', 'medium'),
                        'username': ev.get('username', ''),
                        'eventType': ev.get('eventType', ''),
                        'title': f"Security [{ev.get('eventType')}]: {ev.get('summary') or ev.get('username') or 'Event'}",
                        'subtitle': f"IP: {ev.get('ip') or 'n/a'} · {ev.get('path') or ''}".strip(' ·'),
                        'timestamp': ts,
                    })
    else:
        store = get_in_memory_store()
        if 'signup' in types_to_fetch:
            for u in store.get('users', []):
                ts = str(u.get('createdAt') or '')
                if ts:
                    feed.append({'type': 'signup', 'severity': 'info', 'username': u.get('username', ''), 'title': f"New user @{u.get('username')}", 'subtitle': u.get('email', ''), 'timestamp': ts})
        if 'payment' in types_to_fetch:
            for pay in store.get('payments', []):
                ts = str(pay.get('verifiedAt') or pay.get('createdAt') or '')
                if ts:
                    st = (pay.get('status') or 'created').lower()
                    st_word = {'paid': 'SUCCESS', 'processing': 'PROCESSING (HOLD)', 'failed': 'FAILED', 'refunded': 'REFUNDED'}.get(st, 'AWAITING (<5M)')
                    amt = pay.get('priceInr') or (int(pay.get('amountPaise', 0)) // 100)
                    c_title = ALL_40_METADATA.get(pay.get('courseSlug'), {}).get('title', pay.get('courseSlug'))
                    feed.append({'type': 'payment', 'status': st, 'severity': 'warning' if st == 'failed' else 'info', 'username': pay.get('username', ''), 'title': f"Payment {st_word}: ₹{amt} from @{pay.get('username')}", 'subtitle': f"{c_title} ({pay.get('level')}) · {pay.get('orderId')}", 'timestamp': ts})
        if 'enrollment' in types_to_fetch:
            for pur in store.get('purchases', []):
                ts = str(pur.get('purchaseDate') or pur.get('updatedAt') or '')
                if ts:
                    c_title = ALL_40_METADATA.get(pur.get('courseSlug'), {}).get('title', pur.get('courseSlug'))
                    feed.append({'type': 'enrollment', 'severity': 'info', 'username': pur.get('username', ''), 'title': f"Enrolled @{pur.get('username')} in {c_title}", 'subtitle': f"Level: {(pur.get('level') or '').title()} · 120-day access", 'timestamp': ts})
        if 'session' in types_to_fetch:
            raw_s = store.get('sessions', {})
            for s in (raw_s.values() if isinstance(raw_s, dict) else raw_s):
                ts = str(s.get('endedAt') or s.get('startedAt') or '')
                if ts:
                    sid = _norm_sim(s) or 'simulator'
                    st_word = 'completed' if s.get('endedAt') else 'started'
                    feed.append({'type': 'session', 'severity': 'info', 'username': s.get('username', ''), 'title': f"@{s.get('username')} {st_word} {sid}", 'subtitle': f"Score: {s.get('score', 0)}", 'timestamp': ts})
        if 'feedback' in types_to_fetch:
            for m in store.get('contact_messages', []):
                ts = str(m.get('createdAt') or '')
                if ts:
                    feed.append({'type': 'feedback', 'severity': 'info', 'username': m.get('name', ''), 'title': f"{(m.get('type') or 'contact').title()}: {m.get('subject') or 'Message'}", 'subtitle': f"From {m.get('name', 'Visitor')} ({m.get('email', '')})", 'timestamp': ts})
        if 'admin' in types_to_fetch:
            for lg in store.get('admin_audit_log', []):
                ts = str(lg.get('timestamp') or '')
                if ts:
                    feed.append({'type': 'admin', 'severity': 'medium', 'username': lg.get('adminUsername', ''), 'title': f"Admin @{lg.get('adminUsername')}: {lg.get('action')}", 'subtitle': f"{lg.get('targetType')} {lg.get('targetId')} · {lg.get('reason') or ''}".strip(' ·'), 'timestamp': ts})
        if 'security' in types_to_fetch:
            for ev in store.get('security_events', []):
                ts = str(ev.get('timestamp') or '')
                if ts:
                    feed.append({'type': 'security', 'severity': ev.get('severity', 'medium'), 'username': ev.get('username', ''), 'eventType': ev.get('eventType', ''), 'title': f"Security [{ev.get('eventType')}]: {ev.get('summary') or ev.get('username') or 'Event'}", 'subtitle': f"IP: {ev.get('ip') or 'n/a'} · {ev.get('path') or ''}".strip(' ·'), 'timestamp': ts})

    filtered = []
    for item in feed:
        ts_d = (item.get('timestamp') or '')[:10]
        if date_from and ts_d < date_from:
            continue
        if date_to and ts_d > date_to:
            continue
        if sev_f not in ('', 'all') and (item.get('severity') or '').lower() != sev_f:
            continue
        if uf and uf.lower() not in f"{item.get('username', '')} {item.get('title', '')} {item.get('subtitle', '')}".lower():
            continue
        if q_low and q_low not in f"{item.get('title', '')} {item.get('subtitle', '')} {item.get('type', '')}".lower():
            continue
        filtered.append(item)

    filtered.sort(key=lambda x: x.get('timestamp', ''), reverse=True)
    total = len(filtered)
    total_pages = max(1, (total + limit - 1) // limit)
    safe_page = min(max(1, page), total_pages)
    start = (safe_page - 1) * limit
    return {
        'success': True,
        'events': filtered[start:start + limit],
        'total': total,
        'page': safe_page,
        'totalPages': total_pages,
    }
