import base64
import datetime
import hashlib
import hmac
import json
import logging
import secrets
import urllib.error
import urllib.request
from flask import Blueprint, jsonify, request
from app.config import (
    RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET,
    ALLOW_DEMO_PAYMENTS,
)
from app.middleware.auth import require_auth, get_current_user_from_req
from app.services.payment_lifecycle import (
    PAYMENT_TIMEOUT_MINUTES,
    PAYMENT_TIMEOUT_SECONDS,
    expire_stale_payments,
)
from database.connection import get_db, get_in_memory_store
from database.seed.course_levels import DEFAULT_LEVEL_PRICES, ACCESS_DAYS
from database.seed.cyber_courses_catalog import ALL_40_METADATA

payments_bp = Blueprint('payments', __name__)
logger = logging.getLogger(__name__)
VALID_LEVELS = ('beginner', 'intermediate', 'advanced')


def _norm_slug(course_slug):
    return 'ransomware' if course_slug == 'ransomware-defense' else course_slug


def get_level_price(course_slug, level):
    slug = _norm_slug(course_slug)
    db = get_db()
    if db is not None:
        doc = db.course_levels.find_one({'courseSlug': slug, 'level': level})
        if doc and isinstance(doc.get('priceInr'), (int, float)):
            return int(doc['priceInr'])
    else:
        for d in get_in_memory_store().get('course_levels', []):
            if d.get('courseSlug') == slug and d.get('level') == level:
                return int(d.get('priceInr', DEFAULT_LEVEL_PRICES.get(level, 199)))
    return int(DEFAULT_LEVEL_PRICES.get(level, 199))


def _serialize_promo(p):
    out = {k: v for k, v in p.items() if k != '_id'}
    if '_id' in p:
        out['id'] = str(p['_id'])
    elif 'id' in p:
        out['id'] = str(p['id'])
    slug = out.get('courseSlug') or 'all'
    if slug == 'all':
        out['courseTitle'] = 'All 40 Cyber Defense Courses'
    else:
        out['courseTitle'] = ALL_40_METADATA.get(slug, {}).get('title', slug)
    return out


def get_active_promotions(now_dt=None):
    now_dt = now_dt or datetime.datetime.utcnow()
    db = get_db()
    if db is not None:
        raw = list(db.course_promotions.find({'active': True}).sort('createdAt', -1))
    else:
        raw = [dict(p) for p in get_in_memory_store().get('course_promotions', []) if p.get('active')]
        raw.sort(key=lambda x: x.get('createdAt') or '', reverse=True)

    active = []
    for p in raw:
        starts = (p.get('startsAt') or '').strip()
        if starts:
            try:
                st_str = starts if 'T' in starts else f"{starts}T00:00:00"
                st_dt = datetime.datetime.fromisoformat(st_str.replace('Z', ''))
                if st_dt > now_dt:
                    continue
            except Exception:
                pass
        exp = (p.get('expiresAt') or '').strip()
        if exp:
            try:
                exp_str = exp if 'T' in exp else f"{exp}T23:59:59"
                exp_dt = datetime.datetime.fromisoformat(exp_str.replace('Z', ''))
                if exp_dt < now_dt:
                    continue
            except Exception:
                pass
        active.append(_serialize_promo(p))
    return active


def get_effective_level_price(course_slug, level, base_price=None, promos=None):
    slug = _norm_slug(course_slug)
    if base_price is None:
        base_price = get_level_price(slug, level)
    if promos is None:
        promos = get_active_promotions()
    best_discount = 0
    best_promo = None
    for p in promos:
        p_slug = p.get('courseSlug') or 'all'
        p_lvl = (p.get('level') or 'all').lower()
        if p_slug not in ('all', slug):
            continue
        if p_lvl not in ('all', level):
            continue
        disc = int(p.get('discountPercent') or 0)
        if disc > best_discount:
            best_discount = min(90, max(0, disc))
            best_promo = p

    if best_discount > 0:
        final_price = max(1, round(base_price * (100 - best_discount) / 100))
    else:
        final_price = base_price
    return int(final_price), int(base_price), int(best_discount), best_promo


def _evaluate_purchase_record(rec, now_dt):
    if not rec:
        return {
            'unlocked': False,
            'expired': False,
            'expiringSoon': False,
            'remainingDays': 0,
            'purchaseDate': None,
            'expiryDate': None,
            'renewalHistory': [],
        }
    exp_str = rec.get('expiryDate') or ''
    try:
        exp_dt = datetime.datetime.fromisoformat(exp_str.replace('Z', ''))
    except Exception:
        exp_dt = now_dt - datetime.timedelta(seconds=1)

    delta_secs = (exp_dt - now_dt).total_seconds()
    remaining_days = max(0, int((delta_secs + 86399) // 86400)) if delta_secs > 0 else 0
    unlocked = delta_secs > 0
    expired = not unlocked
    expiring_soon = unlocked and remaining_days <= 7
    return {
        'unlocked': unlocked,
        'expired': expired,
        'expiringSoon': expiring_soon,
        'remainingDays': remaining_days,
        'purchaseDate': rec.get('purchaseDate'),
        'expiryDate': rec.get('expiryDate'),
        'renewalHistory': rec.get('renewalHistory', []),
    }


def _get_course_prices_by_level(slug, db=None):
    db = db if db is not None else get_db()
    prices = {lvl: int(DEFAULT_LEVEL_PRICES.get(lvl, 199)) for lvl in VALID_LEVELS}
    if db is not None:
        for doc in db.course_levels.find({'courseSlug': slug}, {'_id': 0, 'level': 1, 'priceInr': 1}):
            lvl = doc.get('level')
            if lvl in prices and isinstance(doc.get('priceInr'), (int, float)):
                prices[lvl] = int(doc['priceInr'])
    else:
        for d in get_in_memory_store().get('course_levels', []):
            if d.get('courseSlug') == slug and d.get('level') in prices:
                prices[d['level']] = int(d.get('priceInr', prices[d['level']]))
    return prices


def _build_course_access_map(slug, user_role, records, prices_by_level, promos, now_dt):
    if user_role == 'admin':
        out = {}
        for lvl in VALID_LEVELS:
            eff_price, base_price, disc_pct, _ = get_effective_level_price(
                slug, lvl, base_price=prices_by_level.get(lvl), promos=promos
            )
            out[lvl] = {
                'level': lvl,
                'priceInr': eff_price,
                'basePriceInr': base_price,
                'discountPercent': disc_pct,
                'accessDays': ACCESS_DAYS,
                'unlocked': True,
                'expired': False,
                'expiringSoon': False,
                'remainingDays': ACCESS_DAYS,
                'purchaseDate': None,
                'expiryDate': None,
                'renewalHistory': [],
                'adminBypass': True,
            }
        return out

    out = {}
    for lvl in VALID_LEVELS:
        ev = _evaluate_purchase_record(records.get(lvl), now_dt)
        eff_price, base_price, disc_pct, _ = get_effective_level_price(
            slug, lvl, base_price=prices_by_level.get(lvl), promos=promos
        )
        ev['level'] = lvl
        ev['priceInr'] = eff_price
        ev['basePriceInr'] = base_price
        ev['discountPercent'] = disc_pct
        ev['accessDays'] = ACCESS_DAYS
        out[lvl] = ev
    return out


def get_user_course_access_map(username, course_slug, user_role='learner', promos=None, prices_by_level=None, records=None):
    slug = _norm_slug(course_slug)
    now_dt = datetime.datetime.utcnow()
    db = get_db()

    if promos is None:
        promos = get_active_promotions(now_dt=now_dt)
    if prices_by_level is None:
        prices_by_level = _get_course_prices_by_level(slug, db=db)

    if records is None:
        records = {}
        if user_role != 'admin' and username:
            if db is not None:
                for p in db.purchases.find({'username': username, 'courseSlug': slug}):
                    records[p.get('level')] = p
            else:
                for p in get_in_memory_store().get('purchases', []):
                    if p.get('username') == username and p.get('courseSlug') == slug:
                        records[p.get('level')] = p

    return _build_course_access_map(slug, user_role, records, prices_by_level, promos, now_dt)


def get_all_courses_access_maps(username, slugs, user_role='learner'):
    """Batch-load purchases, level prices, and active promotions in <=3 DB queries across all courses."""
    now_dt = datetime.datetime.utcnow()
    db = get_db()
    promos = get_active_promotions(now_dt=now_dt)

    prices_by_course = {}
    purchases_by_course = {}

    if db is not None:
        for doc in db.course_levels.find({}, {'_id': 0, 'courseSlug': 1, 'level': 1, 'priceInr': 1}):
            cs = doc.get('courseSlug')
            lvl = doc.get('level')
            if cs and lvl in VALID_LEVELS and isinstance(doc.get('priceInr'), (int, float)):
                prices_by_course.setdefault(cs, {})[lvl] = int(doc['priceInr'])

        if username and user_role != 'admin':
            for p in db.purchases.find({'username': username}):
                cs = p.get('courseSlug')
                if cs:
                    purchases_by_course.setdefault(cs, {})[p.get('level')] = p
    else:
        store = get_in_memory_store()
        for doc in store.get('course_levels', []):
            cs = doc.get('courseSlug')
            lvl = doc.get('level')
            if cs and lvl in VALID_LEVELS and isinstance(doc.get('priceInr'), (int, float)):
                prices_by_course.setdefault(cs, {})[lvl] = int(doc['priceInr'])
        if username and user_role != 'admin':
            for p in store.get('purchases', []):
                if p.get('username') == username and p.get('courseSlug'):
                    purchases_by_course.setdefault(p['courseSlug'], {})[p.get('level')] = p

    out = {}
    for raw_slug in slugs:
        slug = _norm_slug(raw_slug)
        base_map = {lvl: prices_by_course.get(slug, {}).get(lvl, int(DEFAULT_LEVEL_PRICES.get(lvl, 199))) for lvl in VALID_LEVELS}
        out[raw_slug] = _build_course_access_map(
            slug,
            user_role,
            purchases_by_course.get(slug, {}),
            base_map,
            promos,
            now_dt,
        )
    return out


def has_active_level_access(username, course_slug, level, user_role='learner'):
    if user_role == 'admin':
        return True
    if not username or level not in VALID_LEVELS:
        return False
    slug = _norm_slug(course_slug)
    db = get_db()
    rec = None
    if db is not None:
        rec = db.purchases.find_one({'username': username, 'courseSlug': slug, 'level': level})
    else:
        for p in get_in_memory_store().get('purchases', []):
            if p.get('username') == username and p.get('courseSlug') == slug and p.get('level') == level:
                rec = p
                break
    return bool(_evaluate_purchase_record(rec, datetime.datetime.utcnow()).get('unlocked'))


def grant_or_renew_level_access(username, course_slug, level, payment_id, amount_paise):
    slug = _norm_slug(course_slug)
    now_dt = datetime.datetime.utcnow()
    now_iso = now_dt.isoformat()
    db = get_db()

    existing = None
    if db is not None:
        existing = db.purchases.find_one({'username': username, 'courseSlug': slug, 'level': level})
    else:
        for p in get_in_memory_store().get('purchases', []):
            if p.get('username') == username and p.get('courseSlug') == slug and p.get('level') == level:
                existing = p
                break

    base_dt = now_dt
    action_type = 'initial'
    if existing:
        action_type = 'renewal'
        try:
            cur_exp = datetime.datetime.fromisoformat((existing.get('expiryDate') or '').replace('Z', ''))
            if cur_exp > now_dt:
                base_dt = cur_exp
        except Exception:
            pass

    new_exp_dt = base_dt + datetime.timedelta(days=ACCESS_DAYS)
    new_exp_iso = new_exp_dt.isoformat()
    history = list(existing.get('renewalHistory', [])) if existing else []
    history.append({
        'type': action_type,
        'date': now_iso,
        'expiryDate': new_exp_iso,
        'paymentId': payment_id,
        'amountPaise': amount_paise,
    })

    doc = {
        'username': username,
        'courseSlug': slug,
        'level': level,
        'purchaseDate': existing.get('purchaseDate', now_iso) if existing else now_iso,
        'expiryDate': new_exp_iso,
        'status': 'active',
        'lastPaymentId': payment_id,
        'renewalHistory': history,
        'updatedAt': now_iso,
    }

    if db is not None:
        db.purchases.update_one(
            {'username': username, 'courseSlug': slug, 'level': level},
            {'$set': doc},
            upsert=True
        )
    else:
        purchases = get_in_memory_store().setdefault('purchases', [])
        if existing:
            existing.update(doc)
        else:
            purchases.append(doc)

    return doc


def _create_razorpay_order(amount_paise, receipt, notes):
    auth_raw = f"{RAZORPAY_KEY_ID}:{RAZORPAY_KEY_SECRET}".encode('utf-8')
    auth_b64 = base64.b64encode(auth_raw).decode('ascii')
    body = json.dumps({
        'amount': int(amount_paise),
        'currency': 'INR',
        'receipt': receipt[:40],
        'notes': notes,
    }).encode('utf-8')
    req = urllib.request.Request(
        'https://api.razorpay.com/v1/orders',
        data=body,
        headers={
            'Authorization': f'Basic {auth_b64}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        err_body = ''
        try:
            err_body = e.read().decode('utf-8', errors='replace')
        except Exception:
            pass
        logger.error('Razorpay orders API HTTP %s: %s', e.code, err_body)
        raise RuntimeError(f'Razorpay API HTTP {e.code}') from e
    except Exception as e:
        logger.exception('Razorpay orders API request failed: %s', type(e).__name__)
        raise


def _verify_razorpay_signature(order_id, payment_id, signature, secret):
    if not order_id or not payment_id or not signature or not secret:
        return False
    msg = f"{order_id}|{payment_id}".encode('utf-8')
    expected = hmac.new(secret.encode('utf-8'), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def _fetch_razorpay_payment(payment_id):
    """Best-effort Razorpay payment lookup to distinguish 'authorized' (on hold) from 'captured'."""
    if not payment_id or not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        return None
    auth_raw = f"{RAZORPAY_KEY_ID}:{RAZORPAY_KEY_SECRET}".encode('utf-8')
    auth_b64 = base64.b64encode(auth_raw).decode('ascii')
    req = urllib.request.Request(
        f'https://api.razorpay.com/v1/payments/{payment_id}',
        headers={'Authorization': f'Basic {auth_b64}'},
        method='GET',
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            return json.loads(resp.read().decode('utf-8'))
    except Exception:
        return None


@payments_bp.route('/promotions', methods=['GET'])
def list_active_promotions():
    promos = get_active_promotions()
    for p in promos:
        target_slug = p.get('courseSlug') or 'all'
        target_lvl = (p.get('level') or 'all').lower()
        sample_slug = 'trojan-horse' if target_slug == 'all' else target_slug
        sample_lvl = 'beginner' if target_lvl == 'all' else target_lvl
        base = get_level_price(sample_slug, sample_lvl)
        disc = int(p.get('discountPercent') or 0)
        p['sampleLevel'] = sample_lvl
        p['basePriceInr'] = base
        p['discountedPriceInr'] = max(1, round(base * (100 - disc) / 100)) if disc > 0 else base
    return jsonify({'success': True, 'promotions': promos})


@payments_bp.route('/course-access/<course_slug>', methods=['GET'])
@require_auth
def get_course_access(course_slug):
    slug = _norm_slug(course_slug)
    if slug not in ALL_40_METADATA:
        return jsonify({'success': False, 'error': 'Course not found.'}), 404
    user = get_current_user_from_req()
    access_map = get_user_course_access_map(
        user.get('username'),
        slug,
        user_role=user.get('role', 'learner')
    )
    return jsonify({'success': True, 'courseSlug': slug, 'levels': access_map})


@payments_bp.route('/create-order', methods=['POST'])
@require_auth
def create_payment_order():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}
    slug = _norm_slug((data.get('courseSlug') or '').strip())
    level = (data.get('level') or '').strip().lower()

    if slug not in ALL_40_METADATA or level not in VALID_LEVELS:
        return jsonify({'success': False, 'error': 'Valid courseSlug and level are required.'}), 400

    price_inr, base_price_inr, discount_percent, best_promo = get_effective_level_price(slug, level)
    amount_paise = price_inr * 100
    now_dt = datetime.datetime.utcnow()
    now_iso = now_dt.isoformat()
    expires_iso = (now_dt + datetime.timedelta(minutes=PAYMENT_TIMEOUT_MINUTES)).isoformat()
    notes = {'username': username, 'courseSlug': slug, 'level': level}

    if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
        try:
            receipt = f"rcpt_{slug[:12]}_{level[:3]}_{secrets.token_hex(4)}"
            rzp_order = _create_razorpay_order(amount_paise, receipt, notes)
            order_id = rzp_order['id']
            key_id = RAZORPAY_KEY_ID
            is_demo = False
        except Exception as e:
            logger.exception('create_payment_order failed for user=%s course=%s level=%s', username, slug, level)
            return jsonify({'success': False, 'error': f'Razorpay order creation failed: {str(e)}'}), 502
    elif ALLOW_DEMO_PAYMENTS:
        order_id = f"order_demo_{secrets.token_hex(6)}"
        key_id = 'rzp_test_demo'
        is_demo = True
    else:
        return jsonify({
            'success': False,
            'error': 'Razorpay keys are not configured on the server (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env).'
        }), 503

    payment_doc = {
        'orderId': order_id,
        'username': username,
        'courseSlug': slug,
        'level': level,
        'amountPaise': amount_paise,
        'priceInr': price_inr,
        'basePriceInr': base_price_inr,
        'discountPercent': discount_percent,
        'promoId': best_promo.get('id') if best_promo else None,
        'accessDays': ACCESS_DAYS,
        'currency': 'INR',
        'status': 'created',
        'amountOnHold': False,
        'isDemo': is_demo,
        'createdAt': now_iso,
        'expiresAt': expires_iso,
    }
    db = get_db()
    if db is not None:
        try:
            db.payments.insert_one(dict(payment_doc))
        except Exception as e:
            logger.exception('MongoDB insert_one failed for orderId=%s user=%s', order_id, username)
            return jsonify({'success': False, 'error': 'Unable to record payment order in database.'}), 500
    else:
        get_in_memory_store().setdefault('payments', []).append(payment_doc)

    logger.info('Created Razorpay orderId=%s user=%s course=%s level=%s amountPaise=%s', order_id, username, slug, level, amount_paise)

    return jsonify({
        'success': True,
        'orderId': order_id,
        'amountPaise': amount_paise,
        'priceInr': price_inr,
        'basePriceInr': base_price_inr,
        'discountPercent': discount_percent,
        'currency': 'INR',
        'keyId': key_id,
        'isDemo': is_demo,
        'courseTitle': ALL_40_METADATA[slug]['title'],
        'level': level,
        'expiresAt': expires_iso,
        'timeoutSeconds': PAYMENT_TIMEOUT_SECONDS,
    })


@payments_bp.route('/verify', methods=['POST'])
@require_auth
def verify_payment():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}
    order_id = (data.get('razorpay_order_id') or '').strip()
    payment_id = (data.get('razorpay_payment_id') or '').strip()
    signature = (data.get('razorpay_signature') or '').strip()

    if not order_id or not payment_id:
        return jsonify({'success': False, 'error': 'Missing payment verification fields.'}), 400

    db = get_db()
    order_rec = None
    if db is not None:
        order_rec = db.payments.find_one({'orderId': order_id, 'username': username})
        dup = db.payments.find_one({'razorpayPaymentId': payment_id, 'status': 'paid'})
        if dup:
            access_map = get_user_course_access_map(username, dup.get('courseSlug'), user.get('role', 'learner'))
            return jsonify({'success': True, 'duplicate': True, 'message': 'Payment already processed.', 'levels': access_map})
    else:
        payments_list = get_in_memory_store().get('payments', [])
        order_rec = next((p for p in payments_list if p.get('orderId') == order_id and p.get('username') == username), None)
        dup = next((p for p in payments_list if p.get('razorpayPaymentId') == payment_id and p.get('status') == 'paid'), None)
        if dup:
            access_map = get_user_course_access_map(username, dup.get('courseSlug'), user.get('role', 'learner'))
            return jsonify({'success': True, 'duplicate': True, 'message': 'Payment already processed.', 'levels': access_map})

    if not order_rec:
        return jsonify({'success': False, 'error': 'Order not found for this user.'}), 404

    if int(order_rec.get('amountPaise') or 0) <= 0 or (order_rec.get('currency') or 'INR') != 'INR':
        return jsonify({'success': False, 'error': 'Invalid order amount or currency.'}), 400

    if order_rec.get('isDemo') and ALLOW_DEMO_PAYMENTS:
        sig_ok = bool(signature == 'demo_verified')
    else:
        sig_ok = _verify_razorpay_signature(order_id, payment_id, signature, RAZORPAY_KEY_SECRET)

    if not sig_ok:
        logger.warning('Invalid Razorpay signature for orderId=%s user=%s', order_id, username)
        return jsonify({'success': False, 'error': 'Invalid Razorpay payment signature.'}), 400

    if order_rec.get('status') == 'refunded':
        return jsonify({'success': False, 'error': 'This order was refunded and cannot be re-verified.'}), 400

    if not order_rec.get('isDemo') and RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
        gw_pay = _fetch_razorpay_payment(payment_id)
        if gw_pay and (gw_pay.get('status') or '').lower() == 'authorized' and not gw_pay.get('captured'):
            now_iso = datetime.datetime.utcnow().isoformat()
            hold_reason = 'Amount authorized and on hold awaiting gateway capture.'
            if db is not None:
                db.payments.update_one(
                    {'orderId': order_id},
                    {'$set': {
                        'razorpayPaymentId': payment_id,
                        'status': 'processing',
                        'amountOnHold': True,
                        'statusReason': hold_reason,
                        'holdAt': now_iso,
                        'updatedAt': now_iso,
                    }},
                )
            else:
                order_rec['razorpayPaymentId'] = payment_id
                order_rec['status'] = 'processing'
                order_rec['amountOnHold'] = True
                order_rec['statusReason'] = hold_reason
                order_rec['holdAt'] = now_iso
                order_rec['updatedAt'] = now_iso
            from app.routes.admin_analytics import invalidate_analytics_cache
            invalidate_analytics_cache()
            return jsonify({
                'success': True,
                'status': 'processing',
                'amountOnHold': True,
                'message': hold_reason,
            }), 202

    now_iso = datetime.datetime.utcnow().isoformat()
    try:
        if db is not None:
            db.payments.update_one(
                {'orderId': order_id},
                {'$set': {
                    'razorpayPaymentId': payment_id,
                    'status': 'paid',
                    'amountOnHold': False,
                    'verifiedAt': now_iso,
                    'updatedAt': now_iso,
                }}
            )
        else:
            order_rec['razorpayPaymentId'] = payment_id
            order_rec['status'] = 'paid'
            order_rec['amountOnHold'] = False
            order_rec['verifiedAt'] = now_iso
            order_rec['updatedAt'] = now_iso

        purchase = grant_or_renew_level_access(
            username,
            order_rec['courseSlug'],
            order_rec['level'],
            payment_id,
            order_rec['amountPaise'],
        )
        from app.routes.admin_analytics import invalidate_analytics_cache
        invalidate_analytics_cache()
    except Exception:
        logger.exception('Failed to finalize payment orderId=%s user=%s', order_id, username)
        return jsonify({'success': False, 'error': 'Failed to activate course access after payment.'}), 500
    access_map = get_user_course_access_map(username, order_rec['courseSlug'], user.get('role', 'learner'))
    return jsonify({
        'success': True,
        'message': f"Unlocked {order_rec['level']} level for {ACCESS_DAYS} days.",
        'purchase': purchase,
        'levels': access_map,
    })


@payments_bp.route('/client-failed', methods=['POST'])
@require_auth
def report_client_payment_failed():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json(silent=True) or {}
    order_id = str(data.get('orderId') or '').strip()
    payment_id = str(data.get('paymentId') or '').strip()
    reason = str(data.get('failureReason') or 'Payment declined or cancelled during checkout.')[:240]

    if not order_id:
        return jsonify({'success': False, 'error': 'orderId is required.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    if db is not None:
        rec = db.payments.find_one({'orderId': order_id, 'username': username})
        if not rec:
            return jsonify({'success': False, 'error': 'Order not found.'}), 404
        if (rec.get('status') or '').lower() in ('paid', 'refunded'):
            return jsonify({'success': True, 'ignored': rec.get('status')})
        updates = {
            'status': 'failed',
            'amountOnHold': False,
            'failureReason': reason,
            'failedAt': now_iso,
            'updatedAt': now_iso,
        }
        if payment_id:
            updates['razorpayPaymentId'] = payment_id
        db.payments.update_one({'orderId': order_id}, {'$set': updates})
    else:
        payments_list = get_in_memory_store().get('payments', [])
        rec = next((p for p in payments_list if p.get('orderId') == order_id and p.get('username') == username), None)
        if not rec:
            return jsonify({'success': False, 'error': 'Order not found.'}), 404
        if (rec.get('status') or '').lower() in ('paid', 'refunded'):
            return jsonify({'success': True, 'ignored': rec.get('status')})
        rec['status'] = 'failed'
        rec['amountOnHold'] = False
        rec['failureReason'] = reason
        rec['failedAt'] = now_iso
        rec['updatedAt'] = now_iso
        if payment_id:
            rec['razorpayPaymentId'] = payment_id

    from app.routes.admin_analytics import invalidate_analytics_cache
    invalidate_analytics_cache()
    return jsonify({'success': True, 'status': 'failed'})


@payments_bp.route('/webhook', methods=['POST'])
def razorpay_webhook():
    if not RAZORPAY_WEBHOOK_SECRET:
        return jsonify({'success': False, 'error': 'Webhook secret not configured.'}), 503

    raw_body = request.get_data()
    sig = request.headers.get('X-Razorpay-Signature', '')
    expected = hmac.new(RAZORPAY_WEBHOOK_SECRET.encode('utf-8'), raw_body, hashlib.sha256).hexdigest()
    if not sig or not hmac.compare_digest(expected, sig):
        return jsonify({'success': False, 'error': 'Invalid webhook signature.'}), 400

    payload = json.loads(raw_body.decode('utf-8') or '{}')
    event = payload.get('event')
    if event not in (
        'payment.authorized',
        'payment.captured',
        'order.paid',
        'payment.failed',
        'refund.created',
        'refund.processed',
        'payment.refunded',
    ):
        return jsonify({'success': True, 'ignored': event})

    entity = payload.get('payload', {}).get('payment', {}).get('entity', {})
    refund_entity = payload.get('payload', {}).get('refund', {}).get('entity', {})
    payment_id = entity.get('id') or refund_entity.get('payment_id')
    order_id = entity.get('order_id')

    if event == 'payment.authorized':
        if not order_id:
            return jsonify({'success': False, 'error': 'Missing order_id in authorized webhook.'}), 400
        now_iso = datetime.datetime.utcnow().isoformat()
        hold_reason = 'Amount authorized and on hold awaiting gateway capture.'
        db = get_db()
        if db is not None:
            existing = db.payments.find_one({'orderId': order_id})
            if existing and (existing.get('status') or '').lower() in ('paid', 'refunded'):
                return jsonify({'success': True, 'ignored': f"already_{existing.get('status')}"})
            upd = {
                'status': 'processing',
                'amountOnHold': True,
                'statusReason': hold_reason,
                'holdAt': now_iso,
                'updatedAt': now_iso,
            }
            if payment_id:
                upd['razorpayPaymentId'] = payment_id
            db.payments.update_one({'orderId': order_id}, {'$set': upd})
        else:
            payments_list = get_in_memory_store().setdefault('payments', [])
            rec = next((p for p in payments_list if p.get('orderId') == order_id), None)
            if rec:
                if (rec.get('status') or '').lower() in ('paid', 'refunded'):
                    return jsonify({'success': True, 'ignored': f"already_{rec.get('status')}"})
                if payment_id:
                    rec['razorpayPaymentId'] = payment_id
                rec['status'] = 'processing'
                rec['amountOnHold'] = True
                rec['statusReason'] = hold_reason
                rec['holdAt'] = now_iso
                rec['updatedAt'] = now_iso
        from app.routes.admin_analytics import invalidate_analytics_cache
        invalidate_analytics_cache()
        return jsonify({'success': True, 'status': 'processing', 'amountOnHold': True})

    if event in ('refund.created', 'refund.processed', 'payment.refunded'):
        refund_id = refund_entity.get('id') or ''
        refund_amount_paise = int(refund_entity.get('amount') or entity.get('amount_refunded') or entity.get('amount') or 0)
        now_iso = datetime.datetime.utcnow().isoformat()
        db = get_db()
        if db is not None:
            q = {'orderId': order_id} if order_id else ({'razorpayPaymentId': payment_id} if payment_id else None)
            if not q:
                return jsonify({'success': False, 'error': 'Missing payment or order reference in refund webhook.'}), 400
            rec = db.payments.find_one(q)
            if rec:
                db.payments.update_one(
                    {'_id': rec['_id']},
                    {'$set': {
                        'status': 'refunded',
                        'amountOnHold': False,
                        'refundId': refund_id,
                        'refundAmountPaise': refund_amount_paise or rec.get('amountPaise', 0),
                        'refundedAt': now_iso,
                        'updatedAt': now_iso,
                    }}
                )
                if rec.get('username') and rec.get('courseSlug') and rec.get('level'):
                    db.purchases.update_one(
                        {'username': rec['username'], 'courseSlug': rec['courseSlug'], 'level': rec['level']},
                        {'$set': {'status': 'refunded', 'expiryDate': now_iso, 'updatedAt': now_iso}}
                    )
        else:
            payments_list = get_in_memory_store().setdefault('payments', [])
            rec = next((p for p in payments_list if (order_id and p.get('orderId') == order_id) or (payment_id and p.get('razorpayPaymentId') == payment_id)), None)
            if rec:
                rec['status'] = 'refunded'
                rec['refundId'] = refund_id
                rec['refundAmountPaise'] = refund_amount_paise or rec.get('amountPaise', 0)
                rec['refundedAt'] = now_iso
                rec['updatedAt'] = now_iso
                for pur in get_in_memory_store().get('purchases', []):
                    if pur.get('username') == rec.get('username') and pur.get('courseSlug') == rec.get('courseSlug') and pur.get('level') == rec.get('level'):
                        pur['status'] = 'refunded'
                        pur['expiryDate'] = now_iso
                        pur['updatedAt'] = now_iso
        from app.routes.admin_analytics import invalidate_analytics_cache
        invalidate_analytics_cache()
        return jsonify({'success': True, 'status': 'refunded', 'refundId': refund_id})

    if event == 'payment.failed':
        if not order_id:
            return jsonify({'success': False, 'error': 'Missing order_id in failed webhook.'}), 400
        failure_reason = entity.get('error_description') or entity.get('error_reason') or 'Payment failed'
        now_iso = datetime.datetime.utcnow().isoformat()
        db = get_db()
        if db is not None:
            existing = db.payments.find_one({'orderId': order_id})
            if existing and existing.get('status') == 'paid':
                return jsonify({'success': True, 'ignored': 'already_paid'})
            if existing and existing.get('status') == 'failed' and existing.get('razorpayPaymentId') == payment_id:
                return jsonify({'success': True, 'duplicate': True})
            upd = {
                'status': 'failed',
                'amountOnHold': False,
                'failureReason': failure_reason,
                'failedAt': now_iso,
                'updatedAt': now_iso,
            }
            if payment_id:
                upd['razorpayPaymentId'] = payment_id
            db.payments.update_one({'orderId': order_id}, {'$set': upd})
        else:
            payments_list = get_in_memory_store().setdefault('payments', [])
            rec = next((p for p in payments_list if p.get('orderId') == order_id), None)
            if rec:
                if rec.get('status') == 'paid':
                    return jsonify({'success': True, 'ignored': 'already_paid'})
                if rec.get('status') == 'failed' and rec.get('razorpayPaymentId') == payment_id:
                    return jsonify({'success': True, 'duplicate': True})
                if payment_id:
                    rec['razorpayPaymentId'] = payment_id
                rec['status'] = 'failed'
                rec['amountOnHold'] = False
                rec['failureReason'] = failure_reason
                rec['failedAt'] = now_iso
                rec['updatedAt'] = now_iso
        from app.routes.admin_analytics import invalidate_analytics_cache
        invalidate_analytics_cache()
        return jsonify({'success': True, 'status': 'failed'})

    notes = entity.get('notes') or {}
    username = notes.get('username')
    course_slug = _norm_slug(notes.get('courseSlug') or '')
    level = (notes.get('level') or '').lower()

    if not payment_id or not order_id or not username or course_slug not in ALL_40_METADATA or level not in VALID_LEVELS:
        return jsonify({'success': False, 'error': 'Missing required webhook metadata.'}), 400

    db = get_db()
    if db is not None:
        dup = db.payments.find_one({'razorpayPaymentId': payment_id, 'status': 'paid'})
        if dup:
            return jsonify({'success': True, 'duplicate': True})
        now_iso = datetime.datetime.utcnow().isoformat()
        db.payments.update_one(
            {'orderId': order_id},
            {'$set': {
                'razorpayPaymentId': payment_id,
                'status': 'paid',
                'amountOnHold': False,
                'verifiedAt': now_iso,
                'updatedAt': now_iso,
            }},
            upsert=True
        )
    else:
        payments_list = get_in_memory_store().setdefault('payments', [])
        dup = next((p for p in payments_list if p.get('razorpayPaymentId') == payment_id and p.get('status') == 'paid'), None)
        if dup:
            return jsonify({'success': True, 'duplicate': True})
        now_iso = datetime.datetime.utcnow().isoformat()
        rec = next((p for p in payments_list if p.get('orderId') == order_id), None)
        if rec:
            rec['razorpayPaymentId'] = payment_id
            rec['status'] = 'paid'
            rec['amountOnHold'] = False
            rec['verifiedAt'] = now_iso
            rec['updatedAt'] = now_iso

    grant_or_renew_level_access(username, course_slug, level, payment_id, entity.get('amount', 0))
    from app.routes.admin_analytics import invalidate_analytics_cache
    invalidate_analytics_cache()
    return jsonify({'success': True})


@payments_bp.route('/history', methods=['GET'])
@require_auth
def get_payment_history():
    user = get_current_user_from_req()
    username = user.get('username')
    db = get_db()
    expire_stale_payments(db)
    if db is not None:
        purchases = [
            {k: v for k, v in p.items() if k != '_id'}
            for p in db.purchases.find({'username': username})
        ]
        payments = [
            {k: v for k, v in p.items() if k != '_id'}
            for p in db.payments.find({'username': username}).sort('createdAt', -1)
        ]
    else:
        store = get_in_memory_store()
        purchases = [dict(p) for p in store.get('purchases', []) if p.get('username') == username]
        payments = [dict(p) for p in store.get('payments', []) if p.get('username') == username]
        payments.sort(key=lambda x: x.get('createdAt') or '', reverse=True)

    for p in purchases:
        p['courseTitle'] = ALL_40_METADATA.get(p.get('courseSlug'), {}).get('title', p.get('courseSlug'))
    for pay in payments:
        pay['courseTitle'] = ALL_40_METADATA.get(pay.get('courseSlug'), {}).get('title', pay.get('courseSlug'))

    return jsonify({'success': True, 'purchases': purchases, 'payments': payments})
