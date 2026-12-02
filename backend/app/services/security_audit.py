import datetime
from flask import has_request_context, request
from database.connection import get_db, get_in_memory_store


def _safe_ip():
    if not has_request_context():
        return ''
    fwd = request.headers.get('X-Forwarded-For', '')
    if fwd:
        return fwd.split(',')[0].strip()[:64]
    return (request.remote_addr or '')[:64]


def log_security_event(event_type, severity='medium', username='', summary='', details=None):
    """Persist a non-sensitive security telemetry event to MongoDB / memory fallback."""
    now_iso = datetime.datetime.utcnow().isoformat()
    doc = {
        'eventType': str(event_type or 'security_event')[:64],
        'severity': severity if severity in ('low', 'medium', 'high') else 'medium',
        'username': str(username or '')[:80],
        'summary': str(summary or '')[:240],
        'ip': _safe_ip(),
        'path': (request.path[:120] if has_request_context() else ''),
        'method': (request.method[:12] if has_request_context() else ''),
        'timestamp': now_iso,
    }
    if isinstance(details, dict) and details:
        # Never persist secrets/passwords/tokens even if passed accidentally
        blocked = {'password', 'token', 'secret', 'otp', 'code', 'signature'}
        doc['details'] = {
            str(k): str(v)[:180]
            for k, v in details.items()
            if str(k).lower() not in blocked
        }

    db = get_db()
    if db is not None:
        try:
            db.security_events.insert_one(dict(doc))
            return doc
        except Exception:
            pass

    store = get_in_memory_store()
    events = store.setdefault('security_events', [])
    events.insert(0, doc)
    if len(events) > 500:
        del events[500:]
    return doc
