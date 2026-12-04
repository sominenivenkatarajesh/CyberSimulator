import datetime
import os
import threading
from html import escape
from app.services.mailer import send_email
from database.connection import get_db, get_in_memory_store
from database.seed.cyber_courses_catalog import ALL_40_METADATA

TOP_10_CUTOFF = 10
TOP_50_CUTOFF = 50
_RANKING_LOCK = threading.Lock()


def _tier_for_rank(rank):
    if rank is None or rank <= 0:
        return None, None
    if rank <= TOP_10_CUTOFF:
        return 'top10', 'Top 10'
    if rank <= TOP_50_CUTOFF:
        return 'top50', 'Top 50'
    return None, None


def _attempt_sort_key(doc):
    return (
        -float(doc.get('score') or 0.0),
        int(doc.get('timeSeconds') or 999999),
        str(doc.get('completedAt') or '9999-12-31T23:59:59'),
        str(doc.get('username') or '').lower(),
    )


def _compute_ranked_standings(attempt_docs, course_id, level, mode):
    """Reduce attempts to each user's single best run, then rank strictly per (courseId, level, mode)."""
    best_by_user = {}
    for doc in attempt_docs:
        uname = doc.get('username')
        if not uname:
            continue
        existing = best_by_user.get(uname)
        if existing is None or _attempt_sort_key(doc) < _attempt_sort_key(existing):
            best_by_user[uname] = doc

    ordered = sorted(best_by_user.values(), key=_attempt_sort_key)
    course_title = ALL_40_METADATA.get(course_id, {}).get('title', course_id)

    ranked = []
    for idx, doc in enumerate(ordered, start=1):
        tier, badge_label = _tier_for_rank(idx)
        ranked.append({
            'courseId': course_id,
            'courseTitle': doc.get('courseTitle') or course_title,
            'level': level,
            'mode': mode,
            'rank': idx,
            'userId': str(doc.get('userId') or doc.get('username') or ''),
            'username': doc.get('username', ''),
            'score': float(doc.get('score') or 0.0),
            'correctCount': int(doc.get('correctCount') or 0),
            'totalCount': int(doc.get('totalCount') or 0),
            'timeSeconds': int(doc.get('timeSeconds') or 0),
            'completedAt': doc.get('completedAt', ''),
            'tier': tier,
            'badgeLabel': badge_label,
        })
    return ranked


def build_badge_overtaken_email(badge_label, course_title, course_id, level, mode, previous_rank, new_rank=None):
    """
    Build overtaken email alerting only the displaced holder about their badge change.
    Never exposes who overtook them.
    """
    frontend_origin = os.environ.get('FRONTEND_ORIGIN', 'http://localhost:5173').rstrip('/')
    retry_url = f"{frontend_origin}/detection-lab?course={course_id}&level={level}&mode={mode}"
    subject = f"Your {badge_label} badge has been overtaken"

    level_label = str(level or '').upper()
    mode_label = f"{str(mode or '').capitalize()} Mode"
    status_line = (
        f"Your current standing moved to #{new_rank} (now holding Top 50)."
        if new_rank is not None and new_rank <= TOP_50_CUTOFF
        else (
            f"Your current standing moved to #{new_rank} (outside the Top 50)."
            if new_rank is not None
            else "Your standing moved outside the Top 50."
        )
    )

    body_text = (
        f"Hello,\n\n"
        f"Your {badge_label} badge in {course_title} ({level_label} / {mode_label}) has been overtaken.\n"
        f"Previous rank: #{previous_rank}\n"
        f"{status_line}\n\n"
        f"Retake the Detection Lab exam to reclaim your spot:\n"
        f"Try again: {retry_url}\n\n"
        f"-- Cyber Malware Simulator SOC Team\n"
    )

    html_body = (
        f'<div style="background:#050810;color:#e2e8f0;padding:24px;font-family:Segoe UI,Arial,sans-serif;">'
        f'<div style="max-width:560px;margin:0 auto;background:#070C18;border:1px solid #00F0FF33;border-radius:12px;padding:24px;">'
        f'<p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#00F0FF;margin:0 0 8px;">Detection Lab Badge Alert</p>'
        f'<h2 style="margin:0 0 12px;color:#ffffff;font-size:20px;">Your {escape(badge_label)} badge has been overtaken</h2>'
        f'<p style="margin:0 0 14px;color:#cbd5e1;font-size:14px;line-height:1.5;">'
        f'Your <strong>{escape(badge_label)}</strong> standing for '
        f'<strong>{escape(course_title)}</strong> ({escape(level_label)} &middot; {escape(mode_label)}) has changed.'
        f'</p>'
        f'<div style="background:#0A121E;border:1px solid #ffffff1a;border-radius:8px;padding:12px 16px;margin-bottom:18px;font-size:13px;">'
        f'<div><strong>Previous Rank:</strong> #{previous_rank}</div>'
        f'<div style="margin-top:4px;"><strong>Update:</strong> {escape(status_line)}</div>'
        f'</div>'
        f'<a href="{escape(retry_url)}" style="display:inline-block;background:#00ff9c;color:#050810;font-weight:700;'
        f'text-decoration:none;padding:10px 20px;border-radius:8px;font-size:13px;">Try again</a>'
        f'</div></div>'
    )
    return subject, body_text, html_body


def _replace_combo_holders_mongo(db, course_id, level, mode, now_iso, session=None):
    combo_filter = {'courseId': course_id, 'level': level, 'mode': mode}
    prev_holders = list(
        db.detection_badge_holders.find(combo_filter, {'_id': 0}, session=session)
    )
    attempt_docs = list(
        db.detection_attempts.find(
            combo_filter,
            {
                '_id': 0,
                'userId': 1,
                'username': 1,
                'courseTitle': 1,
                'score': 1,
                'correctCount': 1,
                'totalCount': 1,
                'timeSeconds': 1,
                'completedAt': 1,
            },
            session=session,
        )
    )
    ranked = _compute_ranked_standings(attempt_docs, course_id, level, mode)
    new_holders = [dict(r, updatedAt=now_iso) for r in ranked[:TOP_50_CUTOFF]]

    db.detection_badge_holders.delete_many(combo_filter, session=session)
    if new_holders:
        db.detection_badge_holders.insert_many(new_holders, session=session)

    return prev_holders, ranked


def _compute_displaced_notifications(prev_holders, ranked):
    new_rank_by_user = {r['username']: r['rank'] for r in ranked}
    displaced = []
    for prev in prev_holders:
        uname = prev.get('username')
        if not uname:
            continue
        old_rank = int(prev.get('rank') or 0)
        old_tier = prev.get('tier')
        new_rank = new_rank_by_user.get(uname)

        if old_tier == 'top10' and old_rank <= TOP_10_CUTOFF and (new_rank is None or new_rank > TOP_10_CUTOFF):
            displaced.append({
                'username': uname,
                'userId': prev.get('userId', uname),
                'previousRank': old_rank,
                'newRank': new_rank,
                'lostTier': 'top10',
                'lostBadge': 'Top 10',
            })
        elif old_tier == 'top50' and old_rank <= TOP_50_CUTOFF and (new_rank is None or new_rank > TOP_50_CUTOFF):
            displaced.append({
                'username': uname,
                'userId': prev.get('userId', uname),
                'previousRank': old_rank,
                'newRank': new_rank,
                'lostTier': 'top50',
                'lostBadge': 'Top 50',
            })
    return displaced


def _lookup_user_emails(usernames, db):
    if not usernames:
        return {}
    if db is not None:
        docs = list(db.users.find({'username': {'$in': list(usernames)}}, {'_id': 0, 'username': 1, 'email': 1}))
    else:
        store = get_in_memory_store()
        target = set(usernames)
        docs = [u for u in store.get('users', []) if u.get('username') in target]
    return {d['username']: d.get('email', '') for d in docs if d.get('username') and d.get('email')}


def recompute_combo_badges(course_id, level, mode, db=None, notify=True, trigger_username=None):
    """
    Atomically (via MongoDB session transaction when supported, else serialized lock)
    recalculates Top 10 / Top 50 holders for (courseId, level, mode), persists updated
    badge rows, and emails anyone displaced out of Top 10 or Top 50.
    """
    db = db if db is not None else get_db()
    now_iso = datetime.datetime.utcnow().isoformat()
    course_title = ALL_40_METADATA.get(course_id, {}).get('title', course_id)

    with _RANKING_LOCK:
        if db is not None:
            prev_holders = []
            ranked = []
            tx_done = False
            for _tx_try in range(3):
                try:
                    with db.client.start_session() as mongo_session:
                        with mongo_session.start_transaction():
                            prev_holders, ranked = _replace_combo_holders_mongo(
                                db, course_id, level, mode, now_iso, session=mongo_session
                            )
                            tx_done = True
                    break
                except Exception as exc:
                    has_label = getattr(exc, 'has_error_label', None)
                    if callable(has_label) and has_label('TransientTransactionError') and _tx_try < 2:
                        continue
                    tx_done = False
                    break

            if not tx_done:
                prev_holders, ranked = _replace_combo_holders_mongo(
                    db, course_id, level, mode, now_iso, session=None
                )
        else:
            store = get_in_memory_store()
            holders_all = store.setdefault('detection_badge_holders', [])
            prev_holders = [
                dict(h) for h in holders_all
                if h.get('courseId') == course_id and h.get('level') == level and h.get('mode') == mode
            ]
            combo_attempts = [
                dict(a) for a in store.get('detection_attempts', [])
                if a.get('courseId') == course_id and a.get('level') == level and a.get('mode') == mode
            ]
            ranked = _compute_ranked_standings(combo_attempts, course_id, level, mode)
            new_holders = [dict(r, updatedAt=now_iso) for r in ranked[:TOP_50_CUTOFF]]

            store['detection_badge_holders'] = [
                h for h in holders_all
                if not (h.get('courseId') == course_id and h.get('level') == level and h.get('mode') == mode)
            ] + new_holders

    displaced = _compute_displaced_notifications(prev_holders, ranked)

    if notify and displaced:
        emails = _lookup_user_emails([d['username'] for d in displaced], db)
        for item in displaced:
            to_email = emails.get(item['username'])
            if not to_email:
                continue
            subject, body_text, html_body = build_badge_overtaken_email(
                item['lostBadge'],
                course_title,
                course_id,
                level,
                mode,
                item['previousRank'],
                new_rank=item['newRank'],
            )
            try:
                send_email(to_email, subject, body_text, html_body=html_body, email_type='badge_overtaken')
            except Exception as exc:
                print(f"[BADGE MAILER ERROR] {item['username']}: {exc}")

    my_standing = None
    if trigger_username:
        mine = next((r for r in ranked if r['username'] == trigger_username), None)
        if mine:
            my_standing = {
                'rank': mine['rank'],
                'totalParticipants': len(ranked),
                'tier': mine['tier'],
                'badgeLabel': mine['badgeLabel'],
                'bestScore': mine['score'],
                'bestTimeSeconds': mine['timeSeconds'],
            }

    return {
        'standing': my_standing,
        'totalParticipants': len(ranked),
        'displacedCount': len(displaced),
    }


def get_combo_leaderboard(course_id, level, mode, username=None, limit=50, db=None):
    db = db if db is not None else get_db()
    lim = max(1, min(TOP_50_CUTOFF, int(limit or TOP_50_CUTOFF)))
    if db is not None:
        attempt_docs = list(
            db.detection_attempts.find(
                {'courseId': course_id, 'level': level, 'mode': mode},
                {
                    '_id': 0,
                    'userId': 1,
                    'username': 1,
                    'courseTitle': 1,
                    'score': 1,
                    'correctCount': 1,
                    'totalCount': 1,
                    'timeSeconds': 1,
                    'completedAt': 1,
                },
            )
        )
    else:
        store = get_in_memory_store()
        attempt_docs = [
            dict(a) for a in store.get('detection_attempts', [])
            if a.get('courseId') == course_id and a.get('level') == level and a.get('mode') == mode
        ]

    ranked = _compute_ranked_standings(attempt_docs, course_id, level, mode)
    entries = []
    my_standing = None
    total = len(ranked)
    for row in ranked:
        if username and row['username'] == username:
            my_standing = {
                'rank': row['rank'],
                'totalParticipants': total,
                'score': row['score'],
                'correctCount': row['correctCount'],
                'totalCount': row['totalCount'],
                'timeSeconds': row['timeSeconds'],
                'tier': row['tier'],
                'badgeLabel': row['badgeLabel'],
            }
        if len(entries) < lim:
            entries.append({
                'rank': row['rank'],
                'username': row['username'],
                'score': row['score'],
                'correctCount': row['correctCount'],
                'totalCount': row['totalCount'],
                'timeSeconds': row['timeSeconds'],
                'completedAt': row['completedAt'],
                'tier': row['tier'],
                'badgeLabel': row['badgeLabel'],
                'isMe': bool(username and row['username'] == username),
            })

    return {
        'entries': entries,
        'myStanding': my_standing,
        'totalParticipants': total,
    }


def get_user_badges(username, db=None):
    db = db if db is not None else get_db()
    if db is not None:
        docs = list(db.detection_badge_holders.find({'username': username}, {'_id': 0}))
    else:
        store = get_in_memory_store()
        docs = [dict(h) for h in store.get('detection_badge_holders', []) if h.get('username') == username]

    docs.sort(key=lambda d: (0 if d.get('tier') == 'top10' else 1, int(d.get('rank') or 99), str(d.get('courseTitle') or '')))
    return [
        {
            'courseId': d.get('courseId', ''),
            'courseTitle': d.get('courseTitle') or ALL_40_METADATA.get(d.get('courseId', ''), {}).get('title', d.get('courseId', '')),
            'level': d.get('level', ''),
            'mode': d.get('mode', ''),
            'rank': int(d.get('rank') or 0),
            'tier': d.get('tier'),
            'badgeLabel': d.get('badgeLabel') or ('Top 10' if d.get('tier') == 'top10' else 'Top 50'),
            'score': float(d.get('score') or 0.0),
            'timeSeconds': int(d.get('timeSeconds') or 0),
            'updatedAt': d.get('updatedAt', ''),
        }
        for d in docs
        if d.get('tier') in ('top10', 'top50')
    ]
