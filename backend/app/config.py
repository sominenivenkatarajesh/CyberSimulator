import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / '.env'
load_dotenv(dotenv_path=ENV_PATH)

_DEV_JWT_FALLBACK = 'default-dev-jwt-secret-key-32-chars-minimum'
FLASK_ENV = os.environ.get('FLASK_ENV', 'development')
MONGODB_URI = os.environ.get('MONGODB_URI', '')
JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', _DEV_JWT_FALLBACK)
if FLASK_ENV == 'production' and (not JWT_SECRET_KEY or JWT_SECRET_KEY == _DEV_JWT_FALLBACK):
    raise RuntimeError('JWT_SECRET_KEY must be set to a strong secret when FLASK_ENV=production.')
EMAIL_USER = os.environ.get('EMAIL_USER', '')
EMAIL_APP_PASSWORD = os.environ.get('EMAIL_APP_PASSWORD', '')
EMAIL_FROM = os.environ.get('EMAIL_FROM', 'no-reply@cybersimulator.local')
FRONTEND_ORIGIN = os.environ.get('FRONTEND_ORIGIN', 'http://localhost:5173')
PORT = int(os.environ.get('PORT', 5000))
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '')
RAZORPAY_WEBHOOK_SECRET = os.environ.get('RAZORPAY_WEBHOOK_SECRET', '')
ALLOW_DEMO_PAYMENTS = os.environ.get('ALLOW_DEMO_PAYMENTS', '').lower() == 'true'
