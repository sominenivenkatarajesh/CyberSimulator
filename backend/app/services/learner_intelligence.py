import datetime
from pymongo.errors import DuplicateKeyError
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import COURSES_40_DATA, ALL_40_METADATA, ALL_40_TOPICS

STEP_KEYS = ('learn', 'exercises', 'practical', 'simulator')

TOPICS_BY_COURSE = {}
TOPIC_LOOKUP = {}
for _t in ALL_40_TOPICS:
    TOPICS_BY_COURSE.setdefault(_t['academyId'], []).append(_t)
    TOPIC_LOOKUP[_t['id']] = _t

SIM_TITLE_MAP = {
    'trojan': 'Trojan Ingress & C2 Beaconing',
    'ransomware': 'Ransomware Canary & VSS Protection',
    'ransomware-academy': 'Ransomware Academy Range',
    'phishing': 'Credential Harvesting & Social Engineering',
    'worm': 'SMB Lateral Spread & Network Worm',
    'botnet': 'Botnet Swarm Command & Control',
    'incident-response': 'Enterprise Incident Command',
}

RANK_LADDER = [
    (0, 'Recruit'),
    (300, 'Junior Defender'),
    (900, 'SOC Analyst'),
    (1800, 'Threat Hunter'),
    (3200, 'Incident Commander'),
    (5000, 'Principal Security Architect'),
]

ACHIEVEMENT_DEFS = [
    {
        'id': 'first_lab',
        'title': 'First Lab Completed',
        'description': 'Complete your first hands-on cyber range simulation.',
        'category': 'Simulations',
        'xpReward': 100,
        'target': 1,
    },
    {
        'id': 'first_course',
        'title': 'First Course Completed',
        'description': 'Complete 100% of topics in any cybersecurity course.',
        'category': 'Courses',
        'xpReward': 250,
        'target': 1,
    },
    {
        'id': 'malware_explorer',
        'title': 'Malware Explorer',
        'description': 'Progress through 2 Malware category tracks or master Trojan/Ransomware modules.',
        'category': 'Malware',
        'xpReward': 150,
        'target': 2,
    },
    {
        'id': 'phishing_investigator',
        'title': 'Phishing Investigator',
        'description': 'Contain a Phishing range lab or complete topics in Identity & Social tracks.',
        'category': 'Social Engineering',
        'xpReward': 150,
        'target': 1,
    },
    {
        'id': 'network_defender',
        'title': 'Network Defender',
        'description': 'Contain Worm/Botnet range simulations or progress through Network Defense courses.',
        'category': 'Network',
        'xpReward': 150,
        'target': 1,
    },
    {
        'id': 'five_courses',
        'title': 'Five Courses Completed',
        'description': 'Achieve 100% completion across 5 cybersecurity courses.',
        'category': 'Mastery',
        'xpReward': 500,
        'target': 5,
    },
    {
        'id': 'ten_simulations',
        'title': 'Ten Simulations Completed',
        'description': 'Complete 10 evaluated defense or attack simulations in the Cyber Range.',
        'category': 'Simulations',
        'xpReward': 300,
        'target': 10,
    },
    {
        'id': 'streak_seven',
        'title': 'Seven-Day Learning Streak',
        'description': 'Maintain an active daily cybersecurity training streak for 7 consecutive days.',
        'category': 'Consistency',
        'xpReward': 200,
        'target': 7,
    },
]


def _norm_course_slug(course_id):
    if not course_id:
        return ''
    s = str(course_id).strip()
    if s.startswith('academy:'):
        s = s.split(':', 1)[1]
    if s == 'ransomware-defense':
        return 'ransomware'
    return s


def _compute_xp_tier(xp):
    title = 'Recruit'
    next_xp = 300
    prev_xp = 0
    for idx, (thresh, name) in enumerate(RANK_LADDER):
        if xp >= thresh:
            title = name
            prev_xp = thresh
            next_xp = RANK_LADDER[idx + 1][0] if idx + 1 < len(RANK_LADDER) else thresh
    if xp >= RANK_LADDER[-1][0]:
        pct = 100
    else:
        span = max(1, next_xp - prev_xp)
        pct = min(99, max(0, round(((xp - prev_xp) / span) * 100)))
    return title, next_xp, pct


def award_xp_once(username, event_key, points, reason='', db=None):
    """
    Atomically grants XP at most once per (username, event_key) using MongoDB unique index
    or in-memory set guard. Returns True if newly awarded, False if duplicate.
    """
    if not username or not event_key or int(points) <= 0:
        return False
    db = db if db is not None else get_db()
    now_iso = datetime.datetime.utcnow().isoformat()
    pts = int(points)

    if db is not None:
        try:
            db.xp_ledger.insert_one({
                'username': username,
                'eventKey': event_key,
                'points': pts,
                'reason': reason[:120],
                'createdAt': now_iso,
            })
        except DuplicateKeyError:
            return False
        except Exception:
            # Guard in case unique index doesn't exist yet on memory/older DB
            if db.xp_ledger.find_one({'username': username, 'eventKey': event_key}):
                return False
            db.xp_ledger.insert_one({
                'username': username,
                'eventKey': event_key,
                'points': pts,
                'reason': reason[:120],
                'createdAt': now_iso,
            })
        db.users.update_one({'username': username}, {'$inc': {'xp': pts, 'score': pts}})
    else:
        store = get_in_memory_store()
        ledger = store.setdefault('xp_ledger', [])
        if any(x.get('username') == username and x.get('eventKey') == event_key for x in ledger):
            return False
        ledger.append({'username': username, 'eventKey': event_key, 'points': pts, 'reason': reason[:120], 'createdAt': now_iso})
        for u in store.get('users', []):
            if u.get('username', '').lower() == username.lower():
                u['xp'] = int(u.get('xp') or u.get('score') or 0) + pts
                u['score'] = int(u.get('score') or 0) + pts

    return True


def _load_learner_records(username, db=None):
    db = db if db is not None else get_db()
    store = get_in_memory_store()
    if db is not None:
        progress_docs = list(db.progress.find({'username': username}, {'_id': 0}))
        purchases = list(db.purchases.find({'username': username}, {'_id': 0}))
        sessions = list(db.sessions.find({'username': username}, {'_id': 0}).sort('startedAt', -1))
        submissions = list(db.exercise_submissions.find({'username': username}, {'_id': 0}).sort('createdAt', -1))
        unlocked_rows = list(db.user_achievements.find({'username': username}, {'_id': 0}))
        ledger_rows = list(db.xp_ledger.find({'username': username}, {'_id': 0}))
    else:
        progress_docs = [dict(p) for p in store.get('progress', []) if (p.get('username') or '').lower() == username.lower()]
        purchases = [dict(p) for p in store.get('purchases', []) if (p.get('username') or '').lower() == username.lower()]
        raw_s = store.get('sessions', {})
        sess_all = list(raw_s.values()) if isinstance(raw_s, dict) else list(raw_s)
        sessions = sorted([dict(s) for s in sess_all if (s.get('username') or '').lower() == username.lower()], key=lambda x: x.get('startedAt') or '', reverse=True)
        submissions = sorted([dict(x) for x in store.get('exercise_submissions', []) if (x.get('username') or '').lower() == username.lower()], key=lambda x: x.get('createdAt') or '', reverse=True)
        unlocked_rows = [dict(a) for a in store.get('user_achievements', []) if (a.get('username') or '').lower() == username.lower()]
        ledger_rows = [dict(l) for l in store.get('xp_ledger', []) if (l.get('username') or '').lower() == username.lower()]
    return progress_docs, purchases, sessions, submissions, unlocked_rows, ledger_rows


def evaluate_and_build_learner_intelligence(user, db=None):
    """
    Computes verified learner progress, weekly/monthly analytics, quiz performance,
    simulation breakdown, backend-validated XP/achievements (idempotent), and recent activity.
    """
    username = user.get('username')
    db = db if db is not None else get_db()
    store = get_in_memory_store()

    progress_docs, purchases, sessions, submissions, unlocked_rows, ledger_rows = _load_learner_records(username, db=db)

    # 1. Course Progress across all 40 courses (academy:<slug>)
    course_prog_list = []
    started_or_paid_slugs = {p.get('courseSlug') for p in purchases if p.get('courseSlug')}
    malware_started_slugs = set()
    network_started_slugs = set()
    phishing_topics_done = 0
    total_study_seconds = 0
    learning_dates = {}
    recent_lesson_events = []

    for rec in progress_docs:
        cid = str(rec.get('courseId') or '')
        if cid == 'ransomware-academy':
            continue
        slug = _norm_course_slug(cid)
        meta = ALL_40_METADATA.get(slug)
        if not meta:
            continue
        started_or_paid_slugs.add(slug)
        total_study_seconds += int(rec.get('studySeconds') or 0)

        topics = TOPICS_BY_COURSE.get(slug, [])
        total_topics = len(topics)
        completed_topics_list = list(rec.get('completedTopics') or [])
        completed_set = set(completed_topics_list)
        chapters_map = rec.get('chapters') if isinstance(rec.get('chapters'), dict) else {}

        done_steps = 0
        for t in topics:
            tid = t['id']
            if tid in completed_set:
                done_steps += 4
            elif tid in chapters_map and isinstance(chapters_map[tid], dict):
                done_steps += sum(1 for k in STEP_KEYS if chapters_map[tid].get(k))

        total_steps = max(1, total_topics * 4)
        pct = min(100, round((done_steps / total_steps) * 100)) if total_topics else 0
        is_completed = total_topics > 0 and len(completed_set) >= total_topics

        cat = meta.get('category', 'General')
        if done_steps > 0:
            if cat == 'Malware':
                malware_started_slugs.add(slug)
            elif cat == 'Network':
                network_started_slugs.add(slug)
            if slug == 'phishing' or cat == 'Identity & Social':
                phishing_topics_done += max(1, len(completed_set))

        upd = str(rec.get('lastAccessedAt') or rec.get('updatedAt') or rec.get('lastUpdated') or '')
        if upd:
            d10 = upd[:10]
            learning_dates[d10] = learning_dates.get(d10, 0) + max(1, done_steps)

        if done_steps > 0 and upd:
            last_tid = rec.get('lastTopicId')
            last_t = TOPIC_LOOKUP.get(last_tid) if last_tid else (TOPIC_LOOKUP.get(completed_topics_list[-1]) if completed_topics_list else None)
            recent_lesson_events.append({
                'type': 'lesson',
                'title': f"{'Completed' if is_completed else 'Studied'} {last_t.get('title') if last_t else meta.get('title')}",
                'subtitle': f"{meta.get('title')} · {pct}% course mastery",
                'url': f"/courses/{slug}/topics/{last_t['id']}" if last_t else f"/courses/{slug}",
                'timestamp': upd,
            })

        course_prog_list.append({
            'slug': slug,
            'title': meta.get('title', slug),
            'category': cat,
            'difficulty': next((c['level'] for c in COURSES_40_DATA if c['slug'] == slug), 'Intermediate'),
            'percent': pct,
            'completedTopics': len(completed_set),
            'totalTopics': total_topics,
            'isCompleted': is_completed,
            'updatedAt': upd,
        })

    # Include paid but unstarted courses in enrolled count
    for slug in sorted(started_or_paid_slugs):
        if slug in ALL_40_METADATA and not any(c['slug'] == slug for c in course_prog_list):
            meta = ALL_40_METADATA[slug]
            course_prog_list.append({
                'slug': slug,
                'title': meta.get('title', slug),
                'category': meta.get('category', 'General'),
                'difficulty': next((c['level'] for c in COURSES_40_DATA if c['slug'] == slug), 'Intermediate'),
                'percent': 0,
                'completedTopics': 0,
                'totalTopics': len(TOPICS_BY_COURSE.get(slug, [])),
                'isCompleted': False,
                'updatedAt': '',
            })

    course_prog_list.sort(key=lambda x: (-x['percent'], x['title']))
    courses_enrolled = len(started_or_paid_slugs & set(ALL_40_METADATA.keys()))
    courses_completed = sum(1 for c in course_prog_list if c['isCompleted'])
    overall_learning_progress = round(sum(c['percent'] for c in course_prog_list) / len(course_prog_list), 1) if course_prog_list else 0.0

    # 2. Simulations breakdown & simulation time
    completed_sessions = [s for s in sessions if s.get('status') in ('completed', 'won', 'lost') or s.get('endedAt')]
    won_sessions = [s for s in completed_sessions if (s.get('result') or s.get('status')) == 'won']
    sim_time_sec = sum(int(s.get('timeTaken') or 0) for s in completed_sessions)
    sim_accuracies = [float(s.get('accuracy')) for s in completed_sessions if s.get('accuracy') is not None]
    sim_scores = [int(s.get('score') or 0) for s in completed_sessions]

    by_sim = {}
    won_sim_ids = set()
    for s in completed_sessions:
        sid = s.get('simulatorId') or s.get('attackType') or s.get('labId') or 'trojan'
        b = by_sim.setdefault(sid, {'id': sid, 'title': SIM_TITLE_MAP.get(sid, sid.replace('-', ' ').title()), 'runs': 0, 'won': 0, 'bestScore': 0})
        b['runs'] += 1
        if (s.get('result') or s.get('status')) == 'won':
            b['won'] += 1
            won_sim_ids.add(sid)
        b['bestScore'] = max(b['bestScore'], int(s.get('score') or 0))

    # 3. Quiz performance from exercise_submissions
    quiz_total = len(submissions)
    quiz_correct = sum(1 for s in submissions if s.get('isCorrect'))
    quiz_accuracy = round((quiz_correct / quiz_total) * 100, 1) if quiz_total > 0 else None
    quiz_by_topic = {}
    quiz_dates = {}
    for sub in submissions:
        tid = sub.get('chapterId') or 'quiz'
        qb = quiz_by_topic.setdefault(tid, {
            'topicId': tid,
            'topicTitle': TOPIC_LOOKUP.get(tid, {}).get('title', tid),
            'attempts': 0,
            'correct': 0,
            'latestAt': sub.get('createdAt') or '',
        })
        qb['attempts'] += 1
        if sub.get('isCorrect'):
            qb['correct'] += 1
        ts = str(sub.get('createdAt') or '')
        if ts:
            quiz_dates[ts[:10]] = quiz_dates.get(ts[:10], 0) + 1
            if ts > qb['latestAt']:
                qb['latestAt'] = ts

    quiz_topic_rows = sorted(
        [{**v, 'accuracy': round((v['correct'] / v['attempts']) * 100, 1) if v['attempts'] else 0.0} for v in quiz_by_topic.values()],
        key=lambda x: x['latestAt'],
        reverse=True
    )[:8]

    # 4. Validate & persist Milestone Achievements (backend idempotency!)
    longest_streak = int(user.get('longestStreak') or user.get('streakDays') or 0)
    current_streak = int(user.get('streakDays') or 0)
    malware_progress_val = max(len(malware_started_slugs), 2 if ('trojan' in won_sim_ids or 'ransomware' in won_sim_ids) and len(malware_started_slugs) >= 1 else len(malware_started_slugs))
    phishing_progress_val = 1 if ('phishing' in won_sim_ids or phishing_topics_done >= 1) else 0
    network_progress_val = 1 if (('worm' in won_sim_ids or 'botnet' in won_sim_ids) or len(network_started_slugs) >= 1) else 0

    progress_eval = {
        'first_lab': len(completed_sessions),
        'first_course': courses_completed,
        'malware_explorer': malware_progress_val,
        'phishing_investigator': phishing_progress_val,
        'network_defender': network_progress_val,
        'five_courses': courses_completed,
        'ten_simulations': len(completed_sessions),
        'streak_seven': max(longest_streak, current_streak),
    }

    unlocked_map = {r['achievementId']: r for r in unlocked_rows if r.get('achievementId')}
    now_iso = datetime.datetime.utcnow().isoformat()
    newly_unlocked = False

    achievements_out = []
    for adef in ACHIEVEMENT_DEFS:
        aid = adef['id']
        cur_val = int(progress_eval.get(aid, 0))
        target_val = int(adef['target'])
        qualified = cur_val >= target_val
        existing = unlocked_map.get(aid)

        if qualified and not existing:
            rec = {'username': username, 'achievementId': aid, 'title': adef['title'], 'xpReward': adef['xpReward'], 'unlockedAt': now_iso}
            if db is not None:
                try:
                    db.user_achievements.insert_one(dict(rec))
                except Exception:
                    pass
            else:
                store.setdefault('user_achievements', []).append(rec)
            award_xp_once(username, f'achievement:{aid}', adef['xpReward'], reason=f'Achievement: {adef["title"]}', db=db)
            unlocked_map[aid] = rec
            existing = rec
            newly_unlocked = True

        achievements_out.append({
            'id': aid,
            'title': adef['title'],
            'description': adef['description'],
            'category': adef['category'],
            'xpReward': adef['xpReward'],
            'unlocked': bool(existing or qualified),
            'unlockedAt': existing.get('unlockedAt') if existing else None,
            'progressCurrent': min(target_val, cur_val),
            'progressTarget': target_val,
        })

    if newly_unlocked and db is not None:
        fresh_u = db.users.find_one({'username': username}, {'xp': 1, 'score': 1})
        if fresh_u:
            user['xp'] = fresh_u.get('xp', user.get('xp', 0))
            user['score'] = fresh_u.get('score', user.get('score', 0))
    elif newly_unlocked:
        for u in store.get('users', []):
            if (u.get('username') or '').lower() == username.lower():
                user['xp'] = u.get('xp', user.get('xp', 0))
                user['score'] = u.get('score', user.get('score', 0))

    ledger_xp = sum(int(x.get('points') or 0) for x in ledger_rows)
    user_xp = max(int(user.get('xp') or 0), int(user.get('score') or 0), ledger_xp)
    xp_rank_title, next_level_xp, xp_pct = _compute_xp_tier(user_xp)

    # 5. Weekly (7d) & Monthly (30d + 6m) Learning Activity Charts from real DB timestamps
    now_dt = datetime.datetime.utcnow()
    sim_dates = {}
    for s in completed_sessions:
        ts = str(s.get('endedAt') or s.get('startedAt') or '')
        if ts:
            sim_dates[ts[:10]] = sim_dates.get(ts[:10], 0) + 1

    weekly_activity = []
    for i in range(6, -1, -1):
        d = (now_dt - datetime.timedelta(days=i)).date()
        ds = d.isoformat()
        sims_d = sim_dates.get(ds, 0)
        learn_d = learning_dates.get(ds, 0)
        quiz_d = quiz_dates.get(ds, 0)
        weekly_activity.append({
            'date': ds,
            'label': d.strftime('%b %d'),
            'day': d.strftime('%a'),
            'simulations': sims_d,
            'learningSteps': learn_d,
            'quizAttempts': quiz_d,
            'count': sims_d + learn_d + quiz_d,
        })

    monthly_activity = []
    active_days_30 = 0
    for i in range(29, -1, -1):
        d = (now_dt - datetime.timedelta(days=i)).date()
        ds = d.isoformat()
        cnt = sim_dates.get(ds, 0) + learning_dates.get(ds, 0) + quiz_dates.get(ds, 0)
        if cnt > 0:
            active_days_30 += 1
        monthly_activity.append({
            'date': ds,
            'label': d.strftime('%b %d'),
            'count': cnt,
            'simulations': sim_dates.get(ds, 0),
            'learning': learning_dates.get(ds, 0) + quiz_dates.get(ds, 0),
        })

    # 6. Recent Activity Stream (Lessons, Simulations, Quizzes, Achievements, Enrollments)
    recent_activity = []
    recent_activity.extend(recent_lesson_events)
    for s in completed_sessions[:12]:
        sid = s.get('simulatorId') or s.get('attackType') or s.get('labId') or 'trojan'
        res_label = (s.get('result') or s.get('status') or 'completed').upper()
        recent_activity.append({
            'type': 'simulation',
            'title': f"{SIM_TITLE_MAP.get(sid, sid.replace('-', ' ').title())} ({res_label})",
            'subtitle': f"Score {s.get('score', 0)} · Accuracy {s.get('accuracy', 0)}%",
            'url': f"/simulators/{sid}",
            'timestamp': s.get('endedAt') or s.get('startedAt') or '',
        })
    for qr in quiz_topic_rows[:6]:
        if qr.get('latestAt'):
            recent_activity.append({
                'type': 'quiz',
                'title': f"Quiz: {qr['topicTitle']}",
                'subtitle': f"{qr['correct']}/{qr['attempts']} correct ({qr['accuracy']}%)",
                'timestamp': qr['latestAt'],
            })
    for a in unlocked_map.values():
        if a.get('unlockedAt'):
            recent_activity.append({
                'type': 'achievement',
                'title': f"Unlocked Achievement: {a.get('title')}",
                'subtitle': f"+{a.get('xpReward', 0)} XP awarded",
                'timestamp': a['unlockedAt'],
            })
    for p in purchases[:10]:
        ts = str(p.get('purchaseDate') or p.get('updatedAt') or '')
        if ts:
            c_title = ALL_40_METADATA.get(p.get('courseSlug'), {}).get('title', p.get('courseSlug'))
            recent_activity.append({
                'type': 'enrollment',
                'title': f"Enrolled in {c_title}",
                'subtitle': f"{(p.get('level') or '').title()} level · 120-day access",
                'url': f"/courses/{p.get('courseSlug')}",
                'timestamp': ts,
            })

    recent_activity = [r for r in recent_activity if r.get('timestamp')]
    recent_activity.sort(key=lambda x: x.get('timestamp', ''), reverse=True)

    return {
        'summary': {
            'coursesEnrolled': courses_enrolled,
            'coursesCompleted': courses_completed,
            'overallLearningProgress': overall_learning_progress,
            'trackedStudySeconds': total_study_seconds,
            'simulationTimeSeconds': sim_time_sec,
            'totalLearningSeconds': total_study_seconds + sim_time_sec,
            'quizTotalAttempts': quiz_total,
            'quizCorrectCount': quiz_correct,
            'quizAccuracy': quiz_accuracy,
            'xpPoints': user_xp,
            'xpLevel': next((i + 1 for i, (th, _) in enumerate(reversed(RANK_LADDER)) if user_xp >= th), 1),
            'xpRankTitle': xp_rank_title,
            'nextLevelXp': next_level_xp,
            'xpProgressPercent': xp_pct,
            'achievementsUnlockedCount': sum(1 for a in achievements_out if a['unlocked']),
            'achievementsTotalCount': len(achievements_out),
        },
        'analytics': {
            'weeklyActivity': weekly_activity,
            'monthlyActivity': monthly_activity,
            'courseCompletionList': course_prog_list,
            'quizPerformance': {
                'totalAttempts': quiz_total,
                'correctCount': quiz_correct,
                'accuracyPercent': quiz_accuracy,
                'recentTopics': quiz_topic_rows,
            },
            'simulationStats': {
                'started': len(sessions),
                'completed': len(completed_sessions),
                'won': len(won_sessions),
                'lost': max(0, len(completed_sessions) - len(won_sessions)),
                'winRate': round((len(won_sessions) / len(completed_sessions)) * 100, 1) if completed_sessions else 0.0,
                'avgScore': round(sum(sim_scores) / len(sim_scores), 1) if sim_scores else 0.0,
                'avgAccuracy': round(sum(sim_accuracies) / len(sim_accuracies), 1) if sim_accuracies else None,
                'bySimulator': list(by_sim.values()),
            },
            'streakHistory': {
                'currentStreak': current_streak,
                'longestStreak': longest_streak,
                'lastLoginDate': user.get('lastLoginDate'),
                'todayCompleted': bool(user.get('lastLoginDate') == now_dt.strftime('%Y-%m-%d')),
                'activeDaysLast30': active_days_30,
            },
        },
        'achievements': achievements_out,
        'recentActivity': recent_activity[:20],
    }
