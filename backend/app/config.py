import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / '.env'
load_dotenv(dotenv_path=ENV_PATH)

MONGODB_URI = os.environ.get('MONGODB_URI', '')
JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'default-dev-jwt-secret-key-32-chars-minimum')
EMAIL_USER = os.environ.get('EMAIL_USER', '')
EMAIL_APP_PASSWORD = os.environ.get('EMAIL_APP_PASSWORD', '')
EMAIL_FROM = os.environ.get('EMAIL_FROM', 'no-reply@cybersimulator.local')
FRONTEND_ORIGIN = os.environ.get('FRONTEND_ORIGIN', 'http://localhost:5173')
PORT = int(os.environ.get('PORT', 5000))
