/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - BACKEND SERVER (server.js)
 * Node.js + Express + MongoDB + Nodemailer
 * ==============================================================================
 */

// 1. Load environment variables first
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// 2. Startup check: verify required environment variables are set
const requiredEnv = ['MONGODB_URI', 'JWT_SECRET', 'EMAIL_USER', 'EMAIL_APP_PASSWORD'];
const missingEnv = requiredEnv.filter((name) => !process.env[name] || !process.env[name].trim());

if (missingEnv.length > 0) {
  // Print ONLY the names of missing variables. NEVER print credential values.
  console.error(`Startup error: Missing required environment variables: ${missingEnv.join(', ')}`);
  process.exit(1);
}

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const coursesRoutes = require('./routes/courses');
const chaptersRoutes = require('./routes/chapters');
const leaderboardRoutes = require('./routes/leaderboard');
const { getTransporter } = require('./utils/mailer');

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5500';

// 3. Middlewares
app.use(cors({
  origin: [CLIENT_ORIGIN, 'http://localhost:5000', 'http://127.0.0.1:5000', 'http://localhost:5500', 'http://127.0.0.1:5500'],
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. API Endpoints
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/courses', coursesRoutes);
app.use('/api/chapters', chaptersRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api', leaderboardRoutes);

// System Health Probe
app.get('/api/health', (req, res) => {
  res.json({
    status: 'success',
    service: 'Cyber Malware Simulator Backend',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'offline_fallback',
    timestamp: new Date().toISOString()
  });
});

// 5. Serve Frontend Static Assets & Pages
const publicPath = path.join(__dirname, '..');
app.use(express.static(publicPath));

app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(publicPath, 'register.html'));
});

app.get('/forgot', (req, res) => {
  res.sendFile(path.join(publicPath, 'forgot.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(publicPath, 'dashboard.html'));
});

// 6. Connect to MongoDB
mongoose.set('bufferCommands', false);
if (process.env.MONGODB_URI.includes('<cluster-host>')) {
  console.log('[DATABASE] MongoDB connection error: Atlas host not configured');
} else {
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
      console.log('[DATABASE] MongoDB connected');
    })
    .catch((err) => {
      console.error(`[DATABASE] MongoDB connection error: ${err.message || 'Connection failed'}`);
    });
}

// 7. Verify Email Service
try {
  getTransporter().verify((err) => {
    if (err) {
      console.error(`[MAILER] Email service error: ${err.message || 'Verification failed'}`);
    } else {
      console.log('[MAILER] Email service ready');
    }
  });
} catch (err) {
  console.error(`[MAILER] Email service error: ${err.message || 'Verification failed'}`);
}

// 8. Start Express Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[SERVER] Cyber Malware Simulator active on port ${PORT}`);
});
