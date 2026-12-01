import datetime

def create_user_doc(fullname, username, email, hashed_password):
    return {
        'fullname': fullname.strip(),
        'username': username.strip(),
        'email': email.strip().lower(),
        'password': hashed_password,
        'score': 0,
        'simulationsCompleted': 0,
        'role': 'learner',
        'rank': 'User',
        'nextRank': 'Junior Defender',
        'nextRankScore': 500,
        'progressPercent': 0,
        'avatar': '',
        'twoFactorEnabled': False,
        'emailVerified': False,
        'timezone': 'UTC',
        'lastLoginDate': None,
        'streakDays': 0,
        'longestStreak': 0,
        'favoritesMalware': [],
        'favoritesSimulators': [],
        'createdAt': datetime.datetime.utcnow().isoformat(),
        'updatedAt': datetime.datetime.utcnow().isoformat()
    }

def sanitize_user(user):
    if not user:
        return None
    user_copy = dict(user)
    user_copy.pop('password', None)
    if '_id' in user_copy:
        user_copy['_id'] = str(user_copy['_id'])
    return user_copy
