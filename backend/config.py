import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / '.env'
load_dotenv(dotenv_path=ENV_PATH)

REQUIRED_ENV = ['MONGODB_URI', 'JWT_SECRET']
missing = [var for var in REQUIRED_ENV if not os.environ.get(var)]
if missing:
    print(f"[WARNING] Missing environment variables: {', '.join(missing)}. Running with fallback configuration.")

MONGODB_URI = os.environ.get('MONGODB_URI', '')
JWT_SECRET = os.environ.get('JWT_SECRET', 'cyber-secret-key-32-chars-minimum-token')
PORT = int(os.environ.get('PORT', 5000))
EMAIL_USER = os.environ.get('EMAIL_USER', '')
EMAIL_APP_PASSWORD = os.environ.get('EMAIL_APP_PASSWORD', '')
CLIENT_ORIGIN = os.environ.get('CLIENT_ORIGIN', 'http://localhost:5173')
