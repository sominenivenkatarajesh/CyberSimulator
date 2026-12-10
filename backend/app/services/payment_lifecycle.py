import datetime
import logging
import threading
import time
from database.connection import get_db, get_in_memory_store

logger = logging.getLogger(__name__)

PAYMENT_TIMEOUT_MINUTES = 5
PAYMENT_TIMEOUT_SECONDS = PAYMENT_TIMEOUT_MINUTES * 60
TIMEOUT_FAILURE_REASON = f'Payment failed automatically — not completed within {PAYMENT_TIMEOUT_MINUTES} minutes.'

_SWEEP_LOCK = threading.Lock()
_REAPER_THREAD = None


def parse_utc_timestamp(ts_val):
    """Parse an ISO 8601 timestamp string into a naive UTC datetime, or None if invalid."""
    if not ts_val:
        return None
    if isinstance(ts_val, datetime.datetime):
        if ts_val.tzinfo is not None:
            return ts_val.astimezone(datetime.timezone.utc).replace(tzinfo=None)
        return ts_val
    try:
        raw = str(ts_val).strip()
        if raw.endswith('Z'):
            raw = raw[:-1] + '+00:00'
        dt = datetime.datetime.fromisoformat(raw)
        if dt.tzinfo is not None:
            dt = dt.astimezone(datetime.timezone.utc).replace(tzinfo=None)
        return dt
    except Exception:
        return None


def _invalidate_analytics_safe():
    try:
        from app.routes.admin_analytics import invalidate_analytics_cache
        invalidate_analytics_cache()
    except Exception:
        pass


def normalize_payment_status_filter(raw_status):
    """Map UI/API filter aliases ('success' -> 'paid') consistently."""
    st = (raw_status or '').strip().lower()
    if st == 'success':
        return 'paid'
    return st


def expire_stale_payments(db=None, now=None):
    """
    Transition incomplete checkout orders ('created' / legacy 'pending' without hold)
    that did not become 'paid' within 5 minutes into 'failed'.
    Payments in 'processing' (amount authorized / on hold) are preserved as 'processing'.
    Returns the number of newly failed payment records.
    """
    now_dt = now if isinstance(now, datetime.datetime) else datetime.datetime.utcnow()
    if now_dt.tzinfo is not None:
        now_dt = now_dt.astimezone(datetime.timezone.utc).replace(tzinfo=None)
    cutoff_dt = now_dt - datetime.timedelta(minutes=PAYMENT_TIMEOUT_MINUTES)
    cutoff_iso = cutoff_dt.isoformat()
    now_iso = now_dt.isoformat()

    db_handle = db if db is not None else get_db()
    expired_count = 0

    with _SWEEP_LOCK:
        if db_handle is not None:
            query = {
                'status': {'$in': ['created', 'pending']},
                'amountOnHold': {'$ne': True},
                'createdAt': {'$lte': cutoff_iso},
            }
            try:
                res = db_handle.payments.update_many(
                    query,
                    {
                        '$set': {
                            'status': 'failed',
                            'failureReason': TIMEOUT_FAILURE_REASON,
                            'failedAt': now_iso,
                            'updatedAt': now_iso,
                            'autoExpired': True,
                        }
                    },
                )
                expired_count = int(res.modified_count or 0)
            except Exception as exc:
                logger.warning('Failed to expire stale MongoDB payments: %s', exc)
                expired_count = 0
        else:
            store = get_in_memory_store()
            for pay in store.get('payments', []):
                st = (pay.get('status') or 'created').lower()
                if st not in ('created', 'pending') or pay.get('amountOnHold') is True:
                    continue
                created_dt = parse_utc_timestamp(pay.get('createdAt'))
                if created_dt is not None and created_dt <= cutoff_dt:
                    pay['status'] = 'failed'
                    pay['failureReason'] = TIMEOUT_FAILURE_REASON
                    pay['failedAt'] = now_iso
                    pay['updatedAt'] = now_iso
                    pay['autoExpired'] = True
                    expired_count += 1

    if expired_count > 0:
        _invalidate_analytics_safe()
        logger.info('Auto-expired %s incomplete payment(s) older than %s minutes to failed.', expired_count, PAYMENT_TIMEOUT_MINUTES)

    return expired_count


def start_payment_expiry_worker(interval_seconds=30):
    """Start a single daemon background thread to expire stale unpaid orders every 30s."""
    global _REAPER_THREAD
    if _REAPER_THREAD is not None and _REAPER_THREAD.is_alive():
        return _REAPER_THREAD

    def _loop():
        while True:
            time.sleep(max(10, int(interval_seconds)))
            try:
                expire_stale_payments()
            except Exception:
                pass

    _REAPER_THREAD = threading.Thread(target=_loop, name='payment-expiry-reaper', daemon=True)
    _REAPER_THREAD.start()
    return _REAPER_THREAD
