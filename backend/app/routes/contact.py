import datetime
import re
import uuid
from flask import Blueprint, jsonify, request
from database.connection import get_db, get_in_memory_store
from app.extensions import limiter
from app.middleware.auth import get_current_user_from_req
from app.config import EMAIL_USER, EMAIL_FROM
from app.services.mailer import send_email

contact_bp = Blueprint('contact', __name__)
EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')


@contact_bp.route('', methods=['POST'])
@limiter.limit('5 per hour')
def submit_contact():
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    subject = (data.get('subject') or '').strip()
    message = (data.get('message') or '').strip()

    if not name or not email or not subject or not message:
        return jsonify({'success': False, 'error': 'Name, email, subject, and message are required.'}), 400
    if not EMAIL_RE.match(email):
        return jsonify({'success': False, 'error': 'Please enter a valid email address.'}), 400
    if len(message) < 10:
        return jsonify({'success': False, 'error': 'Message must be at least 10 characters.'}), 400

    current_user = get_current_user_from_req()
    now_iso = datetime.datetime.utcnow().isoformat()
    doc = {
        'id': str(uuid.uuid4()),
        'name': name,
        'email': email,
        'subject': subject,
        'message': message,
        'userId': str(current_user.get('_id', current_user.get('username'))) if current_user else None,
        'username': current_user.get('username') if current_user else None,
        'type': 'contact',
        'status': 'new',
        'createdAt': now_iso,
        'updatedAt': now_iso,
    }

    db = get_db()
    if db is not None:
        res = db.contact_messages.insert_one(dict(doc))
        doc['id'] = str(res.inserted_id)
    else:
        get_in_memory_store().setdefault('contact_messages', []).insert(0, doc)

    support_addr = EMAIL_USER or EMAIL_FROM
    if support_addr and '@' in support_addr:
        send_email(
            support_addr,
            f"[CyberSimulator Contact] {subject}",
            f"From: {name} <{email}>\n\n{message}",
            f"<p><strong>From:</strong> {name} ({email})</p><p>{message}</p>",
        )

    send_email(
        email,
        f"We received your message: {subject}",
        f"Hi {name},\n\nThank you for contacting CyberSimulator Support. Our team has received your message and will respond shortly.\n\n— CyberSimulator Support",
        f"<p>Hi {name},</p><p>Thank you for contacting CyberSimulator Support. Our team has received your message and will respond shortly.</p><p>— CyberSimulator Support</p>",
    )

    return jsonify({'success': True, 'message': 'Your message has been received.', 'id': doc['id']}), 201
