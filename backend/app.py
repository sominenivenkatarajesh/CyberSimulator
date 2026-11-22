import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Ensure backend root is on sys.path
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

# Load backend/.env
env_path = backend_dir / '.env'
load_dotenv(dotenv_path=env_path)

from app import create_app
from app.config import PORT

app = create_app()

if __name__ == '__main__':
    print(f"[SERVER] Cyber Malware Simulator Flask backend listening on http://127.0.0.1:{PORT}")
    app.run(host='0.0.0.0', port=PORT, debug=False)
