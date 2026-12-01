import datetime
import zoneinfo
from database.connection import get_db, get_in_memory_store

LAB_NAMES = {
    'trojan': 'Trojan Ingress & C2 Beaconing',
    'ransomware': 'Ransomware Canary Isolation',
    'sql_injection': 'SQL Injection & Breach Defence',
    'phishing': 'Phishing & Credential Defense',
    'ddos': 'DDoS Volumetric Mitigation',
    'worm': 'Worm Lateral Spread Quarantine'
}

def get_user_timezone(user, req_tz=None):
    """
    Resolve user timezone using ZoneInfo.
    Falls back to user document timezone, then datetime.timezone.utc.
    """
    candidate = req_tz or (user.get('timezone') if user else None) or 'UTC'
    try:
        return zoneinfo.ZoneInfo(candidate), candidate
    except Exception:
        return datetime.timezone.utc, 'UTC'

def parse_iso_utc(ts_str):
    """
    Parse an ISO 8601 string into a UTC timezone-aware datetime.
    """
    if not ts_str:
        return None
    try:
        # Normalize trailing Z
        cleaned = ts_str.replace('Z', '+00:00')
        dt = datetime.datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.astimezone(datetime.timezone.utc)
    except Exception:
        return None

def calculate_user_stats(user, req_tz=None):
    """
    Computes all statistics and activity streaks for the current authenticated user.
    Uses MongoDB aggregation when available, or resilient in-memory aggregation.
    """
    if not user:
        return None

    username = user.get('username')
    user_id = str(user.get('_id')) if user.get('_id') else username
    tz_obj, tz_name = get_user_timezone(user, req_tz)

    db = get_db()
    store = get_in_memory_store()

    # 1. Fetch completed sessions for this user
    completed_sessions = []

    if db is not None:
        try:
            # Query sessions matching userId or username with completion status
            query = {
                '$and': [
                    {
                        '$or': [
                            {'userId': user_id},
                            {'userId': username},
                            {'username': username}
                        ]
                    },
                    {
                        '$or': [
                            {'status': 'completed'},
                            {'status': {'$in': ['won', 'lost']}},
                            {'endedAt': {'$ne': None}}
                        ]
                    }
                ]
            }
            cursor = db.sessions.find(query).sort('endedAt', -1)
            for doc in cursor:
                doc['_id'] = str(doc['_id'])
                completed_sessions.append(doc)
        except Exception as e:
            print("[STATS SERVICE] DB session query error:", e)

    # In-memory store fallback / supplement
    if not completed_sessions and 'sessions' in store and isinstance(store['sessions'], dict):
        for s_id, s in store['sessions'].items():
            s_user = s.get('username', '')
            s_uid = s.get('userId', '')
            if (s_user and s_user.lower() == username.lower()) or (s_uid and s_uid == user_id):
                if s.get('status') in ['completed', 'won', 'lost'] or s.get('endedAt'):
                    completed_sessions.append(dict(s))
        completed_sessions.sort(key=lambda x: x.get('endedAt') or '', reverse=True)

    # 2. Fetch progress records for chapters and lessons
    progress_records = []
    if db is not None:
        try:
            progress_query = {
                '$or': [
                    {'userId': user_id},
                    {'userId': username},
                    {'username': username}
                ]
            }
            progress_records = list(db.progress.find(progress_query))
        except Exception as e:
            print("[STATS SERVICE] DB progress query error:", e)

    if not progress_records and 'progress' in store and isinstance(store['progress'], list):
        for p in store['progress']:
            if p.get('username', '').lower() == username.lower() or p.get('userId') == user_id:
                progress_records.append(dict(p))

    # 3. Compute Basic Totals
    simulations_completed = len(completed_sessions)
    
    # Threats Contained: completed sessions where attack was contained (result == 'won' or status == 'won')
    threats_contained = 0
    accuracies = []
    session_scores = 0

    for s in completed_sessions:
        res = s.get('result') or s.get('status')
        if res == 'won':
            threats_contained += 1
        acc = s.get('accuracy')
        if acc is not None:
            try:
                accuracies.append(float(acc))
            except (ValueError, TypeError):
                pass
        session_scores += s.get('score', 0)

    detection_accuracy = round(sum(accuracies) / len(accuracies), 1) if accuracies else None

    # Chapters and Lessons completed
    completed_chapters_set = set()
    for p in progress_records:
        for ch in p.get('completedChapters', []):
            completed_chapters_set.add(ch)
    chapters_completed = len(completed_chapters_set)
    lessons_completed = chapters_completed # each chapter represents a completed guided lesson

    # 4. Login-Based Streak (authoritative values stored on user record, updated on login)
    tz_obj, tz_name = get_user_timezone(user, req_tz)
    now_local = datetime.datetime.now(tz_obj)
    today_local = now_local.date()

    streak_days = int(user.get('streakDays', 0) or 0)
    longest_streak = int(user.get('longestStreak', 0) or 0)
    last_login_date = user.get('lastLoginDate')
    today_completed = (last_login_date == today_local.isoformat())

    if streak_days == 0:
        streak_message = "Log in daily to build your streak"
    elif today_completed:
        streak_message = f"Logged in today! Best: {longest_streak}d"
    else:
        streak_message = f"Streak active! Best: {longest_streak}d"

    # 5. 14-Day Activity Telemetry (for the chart)
    # Generate array of 14 days: from (today - 13) up to today
    activity_14_days = []
    date_counts = {}
    for i in range(13, -1, -1):
        d = today_local - datetime.timedelta(days=i)
        date_counts[d] = 0

    for s in completed_sessions:
        ts = parse_iso_utc(s.get('endedAt') or s.get('startedAt'))
        if ts:
            d = ts.astimezone(tz_obj).date()
            if d in date_counts:
                date_counts[d] += 1

    total_14d_activity = sum(date_counts.values())
    for d in sorted(date_counts.keys()):
        activity_14_days.append({
            'date': d.isoformat(),
            'label': d.strftime('%b %d'),
            'day': d.strftime('%a'),
            'count': date_counts[d]
        })

    # 6. Recent Incidents (Last 5 Sessions)
    recent_incidents = []
    for s in completed_sessions[:5]:
        attack_type = s.get('attackType') or s.get('labId') or 'trojan'
        title = LAB_NAMES.get(attack_type, attack_type.replace('_', ' ').title())
        result_val = s.get('result') or s.get('status') or 'won'
        recent_incidents.append({
            'sessionId': s.get('sessionId'),
            'labId': attack_type,
            'title': title,
            'result': result_val, # 'won' | 'lost'
            'score': s.get('score', 0),
            'accuracy': s.get('accuracy', 100),
            'timeTaken': s.get('timeTaken', 0),
            'date': s.get('endedAt') or s.get('startedAt') or now_local.isoformat()
        })

    # 7. Global Rank and Score
    user_score = user.get('score', 0)
    # If sessions have a higher sum, sync user score
    if session_scores > user_score:
        user_score = session_scores

    rank = 1
    if db is not None:
        try:
            higher_users = db.users.count_documents({'score': {'$gt': user_score}})
            rank = higher_users + 1
        except Exception:
            rank = 1
    else:
        # In-memory users comparison
        higher_count = sum(1 for u in store.get('users', []) if u.get('score', 0) > user_score)
        rank = higher_count + 1

    # 8. Dynamic Badges
    badges = [
        {
            'id': 'first_blood',
            'name': 'First Containment',
            'description': 'Contained your first cyber threat',
            'icon': 'Shield',
            'unlocked': threats_contained >= 1
        },
        {
            'id': 'sharpshooter',
            'name': 'Sharpshooter',
            'description': 'Maintained 95%+ detection accuracy',
            'icon': 'Target',
            'unlocked': bool(detection_accuracy and detection_accuracy >= 95 and simulations_completed >= 1)
        },
        {
            'id': 'streak_keeper',
            'name': 'Persistent Defender',
            'description': 'Maintained a 3+ day activity streak',
            'icon': 'Flame',
            'unlocked': longest_streak >= 3
        },
        {
            'id': 'trojan_hunter',
            'name': 'Trojan Specialist',
            'description': 'Neutralized Trojan Ingress & severed C2 channels',
            'icon': 'Terminal',
            'unlocked': any(s.get('attackType') == 'trojan' and (s.get('result') == 'won' or s.get('status') == 'won') for s in completed_sessions)
        },
        {
            'id': 'veteran_analyst',
            'name': 'Veteran Analyst',
            'description': 'Completed 5+ full-range simulations',
            'icon': 'Award',
            'unlocked': simulations_completed >= 5
        }
    ]

    joined_at = user.get('createdAt') or now_local.isoformat()
    last_active_at = user.get('lastActiveAt') or user.get('lastActive') or user.get('updatedAt') or joined_at

    return {
        'simulationsCompleted': simulations_completed,
        'threatsContained': threats_contained,
        'threatsContainedDefinition': "Count of completed simulations with a successful containment ('won') outcome.",
        'detectionAccuracy': detection_accuracy,
        'streakDays': streak_days,
        'longestStreak': longest_streak,
        'todayCompleted': today_completed,
        'streakMessage': streak_message,
        'lessonsCompleted': lessons_completed,
        'chaptersCompleted': chapters_completed,
        'badges': badges,
        'rank': rank,
        'score': user_score,
        'recentIncidents': recent_incidents,
        'activity': activity_14_days,
        'total14DayActivity': total_14d_activity,
        'joinedAt': joined_at,
        'lastActiveAt': last_active_at,
        'timezone': tz_name,
        'lastLoginDate': last_login_date
    }


def update_login_streak(user):
    """
    Login-based streak update:
    - lastLoginDate is None -> streakDays = 1
    - lastLoginDate == today -> unchanged
    - lastLoginDate == yesterday -> streakDays += 1
    - lastLoginDate < yesterday -> streakDays = 1 (reset and restart today)
    Updates longestStreak = max(longestStreak, streakDays).
    """
    tz_obj, _ = get_user_timezone(user)
    today = datetime.datetime.now(tz_obj).date()
    yesterday = today - datetime.timedelta(days=1)
    today_str = today.isoformat()
    yesterday_str = yesterday.isoformat()

    last_login_date = user.get('lastLoginDate')
    streak_days = int(user.get('streakDays', 0) or 0)
    longest_streak = int(user.get('longestStreak', 0) or 0)

    if not last_login_date:
        streak_days = 1
    elif last_login_date == today_str:
        if streak_days < 1:
            streak_days = 1
    elif last_login_date == yesterday_str:
        streak_days += 1
    else:
        streak_days = 1

    longest_streak = max(longest_streak, streak_days)
    now_iso = datetime.datetime.utcnow().isoformat()
    updates = {
        'streakDays': streak_days,
        'longestStreak': longest_streak,
        'lastLoginDate': today_str,
        'lastActiveAt': now_iso,
        'updatedAt': now_iso
    }

    username = user.get('username')
    db = get_db()
    if db is not None and username:
        try:
            db.users.update_one({'username': username}, {'$set': updates})
        except Exception as e:
            print("[STREAK] DB update notice:", e)

    store = get_in_memory_store()
    for u in store.get('users', []):
        if u.get('username', '').lower() == (username or '').lower():
            u.update(updates)

    user.update(updates)
    return updates
