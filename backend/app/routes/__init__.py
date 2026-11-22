from .auth import auth_bp
from .profile import profile_bp
from .courses import courses_bp
from .chapters import chapters_bp
from .sessions import sessions_bp
from .leaderboard import leaderboard_bp
from .health import health_bp

__all__ = [
    'auth_bp', 'profile_bp', 'courses_bp',
    'chapters_bp', 'sessions_bp', 'leaderboard_bp', 'health_bp'
]
