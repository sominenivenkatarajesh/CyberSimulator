# Cyber Malware Simulator - Backend Setup

This folder contains the Node.js + Express + MongoDB backend API powering user authentication, secure credential hashing, Nodemailer Gmail SMTP dispatch, and one-time password (OTP) access key recovery.

---

## 1. Environment Configuration

The backend requires environment variables to connect to MongoDB Atlas and Gmail SMTP.

### Step 1: Create `.env` from `.env.example`

In terminal or your file manager, duplicate `.env.example` as `.env` inside the `server/` directory:

```bash
# In the /server directory:
cp .env.example .env
```

Or on Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### Step 2: Configure Environment Variables

Open `server/.env` and supply the required values:

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5500
NODE_ENV=development
MONGODB_URI=mongodb+srv://<db_username>:<db_password>@<cluster-host>/cybersim?retryWrites=true&w=majority
JWT_SECRET=your_long_random_jwt_secret_key_here
EMAIL_USER=your-gmail-address@gmail.com
EMAIL_APP_PASSWORD=your_16_character_app_password
EMAIL_FROM="Cyber Malware Simulator <your-gmail-address@gmail.com>"
```

### MongoDB Atlas Connection Details

- Replace `<db_username>` with your MongoDB Atlas database username (e.g., `venkatrajeshnaidu_db_user`).
- Replace `<db_password>` with your database password (e.g., `ni3rpxoHPnFgl58J`). Note: if your password contains special characters, ensure they are URL-encoded.
- Replace `<cluster-host>` with your MongoDB Atlas cluster hostname (e.g., `cluster0.xxxx.mongodb.net`).
- Target database: `cybersim`.

Example format:
```env
MONGODB_URI=mongodb+srv://venkatrajeshnaidu_db_user:ni3rpxoHPnFgl58J@<cluster-host>/cybersim?retryWrites=true&w=majority
```

### Gmail SMTP Setup

1. Enable **2-Step Verification** on your Google Account: [myaccount.google.com/security](https://myaccount.google.com/security).
2. Go to **App Passwords**: [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Create a new App Password named `CyberSimulator`.
4. Copy the generated 16-character string into `EMAIL_APP_PASSWORD` in `server/.env`.
5. Set `EMAIL_USER` to your Gmail address.

> **Security Note:** Never commit `server/.env` to source control. The `.gitignore` file is configured to exclude `.env` and `node_modules/`.

---

## 2. Startup Guard

When starting `node server.js`, the server automatically verifies that:
- `MONGODB_URI`
- `JWT_SECRET`
- `EMAIL_USER`
- `EMAIL_APP_PASSWORD`

are all defined. If any required variable is empty or missing, the process logs the missing variable name (never printing sensitive values) and safely halts execution.

---

## 3. Running the Server

Install dependencies:
```bash
npm install
```

Start the backend:
```bash
npm start
```

Or run with automatic reload during development:
```bash
npm run dev
```

The server will listen on `http://localhost:5000` and serve both API routes (`/api/auth/*`) and the frontend dashboard and login pages.
