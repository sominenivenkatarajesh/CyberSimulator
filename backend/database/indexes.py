import pymongo

def ensure_indexes(db):
    if db is None:
        return
    try:
        db.users.create_index([('username', pymongo.ASCENDING)], unique=True)
        db.users.create_index([('email', pymongo.ASCENDING)], unique=True)
        db.courses.create_index([('id', pymongo.ASCENDING)], unique=True)
        db.progress.create_index([('username', pymongo.ASCENDING), ('courseId', pymongo.ASCENDING)], unique=True)
        db.sessions.create_index([('sessionId', pymongo.ASCENDING)], unique=True)
        db.sessions.create_index([('userId', pymongo.ASCENDING), ('endedAt', pymongo.ASCENDING)])
        db.sessions.create_index([('username', pymongo.ASCENDING), ('endedAt', pymongo.ASCENDING)])
        db.events.create_index([('sessionId', pymongo.ASCENDING)])
        db.snapshots.create_index([('sessionId', pymongo.ASCENDING)])
        db.victim_environments.create_index([('id', pymongo.ASCENDING)], unique=True)
        db.technique_cards.create_index([('id', pymongo.ASCENDING)], unique=True)
        db.range_instances.create_index([('attackId', pymongo.ASCENDING)], unique=True)
        db.range_instances.create_index([('availableForDefense', pymongo.ASCENDING)])
        db.academy_topics.create_index([('id', pymongo.ASCENDING)], unique=True)
        db.academy_topics.create_index([('academyId', pymongo.ASCENDING), ('level', pymongo.ASCENDING), ('mode', pymongo.ASCENDING), ('order', pymongo.ASCENDING)])
        db.course_levels.create_index([('courseSlug', pymongo.ASCENDING), ('level', pymongo.ASCENDING)], unique=True)
        db.purchases.create_index([('username', pymongo.ASCENDING), ('courseSlug', pymongo.ASCENDING), ('level', pymongo.ASCENDING)], unique=True)
        db.payments.create_index([('orderId', pymongo.ASCENDING)], unique=True)
        existing_pay_indexes = db.payments.index_information()
        rzp_idx = existing_pay_indexes.get('razorpayPaymentId_1')
        if rzp_idx and 'partialFilterExpression' not in rzp_idx:
            db.payments.drop_index('razorpayPaymentId_1')
        db.payments.create_index(
            [('razorpayPaymentId', pymongo.ASCENDING)],
            unique=True,
            partialFilterExpression={'razorpayPaymentId': {'$type': 'string'}}
        )
        db.contact_messages.create_index([('status', pymongo.ASCENDING), ('createdAt', pymongo.DESCENDING)])
        db.ratings.create_index([('targetType', pymongo.ASCENDING), ('targetId', pymongo.ASCENDING), ('username', pymongo.ASCENDING)], unique=True)
        db.ratings.create_index([('hidden', pymongo.ASCENDING), ('createdAt', pymongo.DESCENDING)])
        db.admin_audit_log.create_index([('timestamp', pymongo.DESCENDING)])
        db.course_promotions.create_index([('active', pymongo.ASCENDING), ('createdAt', pymongo.DESCENDING)])
        print("[DATABASE] Indexes verified.")
    except Exception as e:
        print(f"[DATABASE] Notice while creating indexes: {e}")
