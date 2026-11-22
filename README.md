# Cyber Malware Simulator

An interactive cybersecurity learning and threat simulation platform built with **React (Vite) + Tailwind CSS** frontend, **Flask** backend, and **MongoDB Atlas** database.

---

## Safety Sandbox Rule

> **Badge:** `Sandbox: nothing here affects your computer.`  
> All computers, files, processes, emails, IPs, and terminal commands in the simulators exist solely as isolated JavaScript state in the browser tab. Nothing runs real commands or touches the learner's filesystem or network.

---

## Architecture & Directory Layout

```
CyberSimulator/
├── frontend/                     # React 18 + Vite + Tailwind CSS
│   ├── public/                   # Favicon and static assets
│   ├── src/
│   │   ├── api/                  # Axios / fetch API clients
│   │   ├── components/           # UI, layout (AppShell), charts, views
│   │   ├── context/              # AuthContext (JWT cookie & user state)
│   │   ├── pages/                # Auth, dashboard, courses, simulators
│   │   ├── shared/               # SandboxBadge, useSessionRecorder, seededRandom
│   │   ├── simulators/           # One folder per attack (ransomware, phishing, etc.)
│   │   └── styles/               # Cyberpunk design system & custom CSS
│   ├── index.html, vite.config.js, tailwind.config.js, postcss.config.js
│   ├── package.json
│   └── .env.example
│
├── backend/                      # Flask 3.1.x + PyMongo Backend
│   ├── app/                      # Application factory & modules
│   │   ├── __init__.py           # Flask app factory (CORS, SPA fallback, routes)
│   │   ├── config.py             # Loads backend/.env via python-dotenv
│   │   ├── extensions.py         # PyMongo & Flask-Limiter
│   │   ├── routes/               # Blueprints: auth, profile, courses, chapters, sessions, leaderboard
│   │   ├── services/             # Scoring, rank, OTP, mailer services
│   │   ├── middleware/           # Auth decorator, rate limiter, validation
│   │   └── utils/                # Password hashing, JWT token generation
│   ├── database/                 # Database layer
│   │   ├── connection.py         # PyMongo connection with resilient fallback
│   │   ├── models/               # Schemas: user, course, progress, session, event, snapshot
│   │   ├── indexes.py            # MongoDB unique indexes
│   │   ├── seed/                 # Curriculum seed data & demo leaderboard
│   │   └── scripts/              # backup.py, export.py, reset.py
│   ├── tests/                    # Backend API test suite
│   ├── app.py                    # Server entry point ("python app.py" or "flask run")
│   ├── requirements.txt          # Python dependencies
│   ├── .env                      # Secrets & credentials (NEVER committed)
│   └── .env.example              # Template for environment configuration
│
├── docs/                         # Documentation
│   └── screenshots/              # UI verification screenshots & visual artifacts
│
├── legacy/                       # Preserved legacy files (vanilla JS & old Express server)
│   ├── tests/                    # Old headless test scripts
│   ├── server/                   # Old Express backend
│   └── temp/                     # Temporary files and test profiles
│
├── .gitignore                    # Comprehensive ignore rules
└── README.md                     # Project documentation
```

---

## Quick Start

### 1. Backend Setup (Flask)

```bash
cd backend
# Create virtual environment if needed:
# python -m venv .venv
# Activate virtual environment:
# Windows: .\.venv\Scripts\Activate.ps1
# Mac/Linux: source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit .env with your MongoDB Atlas URI and JWT Secret

python app.py
# Server starts at http://127.0.0.1:5000
```

### 2. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
npm run dev
# React Vite dev server starts at http://localhost:5173
# Automatically proxies /api requests to http://127.0.0.1:5000
```

### 3. Production Build

```bash
cd frontend
npm run build
# Flask backend automatically serves the built frontend/dist at http://127.0.0.1:5000/
```
