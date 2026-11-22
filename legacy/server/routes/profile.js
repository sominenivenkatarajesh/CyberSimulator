/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - PROFILE ROUTER (routes/profile.js)
 * Endpoints for Operator Profile & Secure OTP Password Rotation:
 * - POST /api/profile/password/send-otp (Generates 6-digit OTP, bcrypt hash, 5m expiry, Gmail SMTP)
 * - POST /api/profile/password/verify-otp (Validates OTP, max 5 attempts, issues JWT resetToken)
 * - POST /api/profile/password/change (Requires JWT resetToken with purpose 'password-change', updates password)
 * - GET  /api/profile/me (Returns logged in operator details from database)
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const User = require('../models/User');
const { sendMail } = require('../utils/mailer');
const {
  getProfilePasswordOtpEmailHtml,
  getPasswordChangedEmailHtml
} = require('../utils/emailTemplates');

// File-backed fallback storage in case MongoDB Atlas is pending host configuration
const FALLBACK_USERS_FILE = path.join(__dirname, '..', 'data', 'fallback_users.json');

function ensureFallbackDataDir() {
  const dir = path.dirname(FALLBACK_USERS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(FALLBACK_USERS_FILE)) {
    // Seed with admin and demo operator
    const defaultData = [
      {
        id: 'admin-id',
        username: 'admin',
        fullname: 'System Administrator',
        email: 'srajeshnaidu67@gmail.com',
        registeredAt: new Date('2024-01-01').toISOString(),
        simulationsCompleted: 14,
        score: 1850,
        emailVerified: true
      },
      {
        id: 'operator-1',
        username: 'operator',
        fullname: 'Alex Vance',
        email: 'venkatrajeshnaidu17@gmail.com',
        registeredAt: new Date('2024-03-15').toISOString(),
        simulationsCompleted: 8,
        score: 920,
        emailVerified: true
      }
    ];
    fs.writeFileSync(FALLBACK_USERS_FILE, JSON.stringify(defaultData, null, 2), 'utf8');
  }
}

function getFallbackUsers() {
  try {
    ensureFallbackDataDir();
    const raw = fs.readFileSync(FALLBACK_USERS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function saveFallbackUsers(users) {
  try {
    ensureFallbackDataDir();
    fs.writeFileSync(FALLBACK_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
  } catch (e) {
    console.error('[PROFILE] Fallback users save error:', e.message);
  }
}

// Unified user lookup helper: prefers MongoDB, falls back to local storage if DB is disconnected
async function findUserRecord(identifier) {
  if (!identifier) return null;
  const isMongoConnected = mongoose.connection.readyState === 1;

  if (isMongoConnected) {
    try {
      let query;
      if (mongoose.Types.ObjectId.isValid(identifier)) {
        query = { _id: identifier };
      } else {
        const clean = String(identifier).trim().toLowerCase();
        query = { $or: [{ username: clean }, { email: clean }] };
      }
      const dbUser = await User.findOne(query);
      if (dbUser) return dbUser;
    } catch (err) {
      console.error('[PROFILE] DB query error:', err.message);
    }
  }

  // Fallback lookup
  const users = getFallbackUsers();
  const clean = String(identifier).trim().toLowerCase();
  const found = users.find(
    (u) =>
      (u.id && String(u.id) === String(identifier)) ||
      (u.username && u.username.toLowerCase() === clean) ||
      (u.email && u.email.toLowerCase() === clean)
  );

  return found || null;
}

// Unified user save helper
async function saveUserRecord(user) {
  if (user && typeof user.save === 'function') {
    return await user.save();
  }

  // Fallback in-memory/file update
  const users = getFallbackUsers();
  const idx = users.findIndex(
    (u) => (u.id && u.id === user.id) || (u.username && u.username === user.username)
  );
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...user };
  } else {
    users.push(user);
  }
  saveFallbackUsers(users);
  return user;
}

// ------------------------------------------------------------------------------
// AUTHENTICATION MIDDLEWARE: Requires valid session/JWT
// ------------------------------------------------------------------------------
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    let token = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }

    // Also support custom header or session identifier for versatility
    const operatorUsername = req.headers['x-operator-username'] || req.body.activeUsername;

    let userIdentifier = null;

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        userIdentifier = decoded.id || decoded.username || decoded.email;
      } catch (jwtErr) {
        // If token expired and no fallback username provided, reject
        if (!operatorUsername) {
          return res.status(401).json({
            success: false,
            error: 'Session expired. Please log in again.'
          });
        }
      }
    }

    if (!userIdentifier && operatorUsername) {
      userIdentifier = operatorUsername;
    }

    if (!userIdentifier) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Authorization header missing.'
      });
    }

    const user = await findUserRecord(userIdentifier);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Operator record not found in system directory.'
      });
    }

    req.operator = user;
    next();
  } catch (error) {
    console.error('[PROFILE] Auth middleware error:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Authentication processing failure'
    });
  }
}

// ------------------------------------------------------------------------------
// 1. GET CURRENT OPERATOR: GET /api/profile/me
// ------------------------------------------------------------------------------
router.get('/me', requireAuth, async (req, res) => {
  const user = req.operator;
  const score = Number(user.score) || 0;
  const opId = user.operatorId || ('OP-' + (user._id ? user._id.toString().slice(-6) : (user.id || '984210').slice(-6)).toUpperCase());

  // Rank determination
  let rank = 'Recruit';
  let nextRank = 'Junior Defender';
  let nextRankScore = 500;
  let currentTierBase = 0;

  if (score >= 4500) {
    rank = 'Principal Architect';
    nextRank = 'Principal Architect (MAX)';
    nextRankScore = 4500;
    currentTierBase = 4500;
  } else if (score >= 3000) {
    rank = 'Senior Analyst';
    nextRank = 'Principal Architect';
    nextRankScore = 4500;
    currentTierBase = 3000;
  } else if (score >= 1500) {
    rank = 'Cyber Defender';
    nextRank = 'Senior Analyst';
    nextRankScore = 3000;
    currentTierBase = 1500;
  } else if (score >= 500) {
    rank = 'Junior Defender';
    nextRank = 'Cyber Defender';
    nextRankScore = 1500;
    currentTierBase = 500;
  }

  const progressPercent = nextRankScore === currentTierBase
    ? 100
    : Math.min(100, Math.max(0, Math.round(((score - currentTierBase) / (nextRankScore - currentTierBase)) * 100)));

  return res.json({
    success: true,
    user: {
      id: user._id ? user._id.toString() : user.id,
      fullname: user.fullname,
      username: user.username,
      email: user.email,
      phone: user.phone || '',
      avatar: user.avatar || '',
      operatorId: opId,
      registeredAt: user.registeredAt || user.createdAt || new Date().toISOString(),
      simulationsCompleted: user.simulationsCompleted || 0,
      score,
      rank,
      nextRank,
      nextRankScore,
      progressPercent,
      emailVerified: !!user.emailVerified,
      twoFactorEnabled: !!user.twoFactorEnabled,
      lastPasswordChange: user.lastPasswordChange || user.updatedAt || user.registeredAt,
      preferences: user.preferences || {
        emailNotifications: true,
        securityAlerts: true,
        soundEffects: true,
        themeAccent: 'cyan',
        matrixRain: true
      }
    }
  });
});

// ------------------------------------------------------------------------------
// UPDATE PROFILE DETAILS: PUT /api/profile/update
// ------------------------------------------------------------------------------
router.put('/update', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { fullname, username, phone, avatar } = req.body;

    if (!fullname || fullname.trim().length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Full name must be at least 2 characters.'
      });
    }

    if (!username || username.trim().length < 3) {
      return res.status(400).json({
        success: false,
        error: 'Username must be at least 3 characters.'
      });
    }

    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.-]+$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        error: 'Username can only contain letters, numbers, underscores, dashes, and dots.'
      });
    }

    // Check if new username is taken by another operator
    if (cleanUsername !== user.username.toLowerCase()) {
      const existing = await findUserRecord(cleanUsername);
      if (existing && String(existing._id || existing.id) !== String(user._id || user.id)) {
        return res.status(409).json({
          success: false,
          error: 'Username codename is already registered in the security directory.'
        });
      }
    }

    user.fullname = fullname.trim();
    user.username = cleanUsername;
    if (typeof phone === 'string') user.phone = phone.trim();
    if (typeof avatar === 'string') user.avatar = avatar;

    await saveUserRecord(user);

    return res.json({
      success: true,
      message: 'Operator profile updated successfully',
      user: {
        fullname: user.fullname,
        username: user.username,
        phone: user.phone,
        avatar: user.avatar
      }
    });
  } catch (err) {
    console.error('[PROFILE] update error:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to update profile details'
    });
  }
});

// ------------------------------------------------------------------------------
// UPDATE PREFERENCES: PUT /api/profile/preferences
// ------------------------------------------------------------------------------
router.put('/preferences', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const prefs = req.body.preferences || req.body;

    user.preferences = {
      ...(user.preferences || {}),
      emailNotifications: typeof prefs.emailNotifications === 'boolean' ? prefs.emailNotifications : true,
      securityAlerts: typeof prefs.securityAlerts === 'boolean' ? prefs.securityAlerts : true,
      soundEffects: typeof prefs.soundEffects === 'boolean' ? prefs.soundEffects : true,
      themeAccent: prefs.themeAccent || 'cyan',
      matrixRain: typeof prefs.matrixRain === 'boolean' ? prefs.matrixRain : true
    };

    await saveUserRecord(user);

    return res.json({
      success: true,
      message: 'Preferences saved successfully',
      preferences: user.preferences
    });
  } catch (err) {
    console.error('[PROFILE] preferences error:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to update preferences'
    });
  }
});

// ------------------------------------------------------------------------------
// TOGGLE 2FA: PUT /api/profile/2fa
// ------------------------------------------------------------------------------
router.put('/2fa', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { enabled } = req.body;
    user.twoFactorEnabled = Boolean(enabled);
    await saveUserRecord(user);

    return res.json({
      success: true,
      message: `Two-factor authentication ${user.twoFactorEnabled ? 'activated' : 'disabled'}`,
      twoFactorEnabled: user.twoFactorEnabled
    });
  } catch (err) {
    console.error('[PROFILE] 2FA error:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to update 2FA configuration'
    });
  }
});

// ------------------------------------------------------------------------------
// SEND EMAIL CHANGE OTP: POST /api/profile/email/send-otp
// ------------------------------------------------------------------------------
router.post('/email/send-otp', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { newEmail } = req.body;

    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newEmail.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid new email address.'
      });
    }

    const cleanNewEmail = newEmail.trim().toLowerCase();

    // Check if new email already exists
    const existing = await findUserRecord(cleanNewEmail);
    if (existing && String(existing._id || existing.id) !== String(user._id || user.id)) {
      return res.status(409).json({
        success: false,
        error: 'This email address is already registered to another operator.'
      });
    }

    const rawCode = crypto.randomInt(100000, 1000000).toString();
    const salt = await bcrypt.genSalt(10);
    const codeHash = await bcrypt.hash(rawCode, salt);

    user.emailChangeOtpHash = codeHash;
    user.emailChangeOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
    user.pendingNewEmail = cleanNewEmail;

    try {
      const emailHtml = getProfilePasswordOtpEmailHtml(rawCode);
      await sendMail(cleanNewEmail, 'Verify your new operator email address', emailHtml);
    } catch (mailErr) {
      console.error('[PROFILE] email change send-otp error:', mailErr.message);
      return res.status(500).json({
        success: false,
        error: 'Failed to send verification email to the new address.'
      });
    }

    await saveUserRecord(user);

    return res.json({
      success: true,
      message: 'Verification code dispatched to your new email address'
    });
  } catch (err) {
    console.error('[PROFILE] email change send-otp error:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to initiate email verification'
    });
  }
});

// ------------------------------------------------------------------------------
// VERIFY AND UPDATE EMAIL: POST /api/profile/email/verify-update
// ------------------------------------------------------------------------------
router.post('/email/verify-update', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        error: '6-digit verification code is required.'
      });
    }

    if (!user.emailChangeOtpHash || !user.emailChangeOtpExpires || !user.pendingNewEmail) {
      return res.status(400).json({
        success: false,
        error: 'No active email verification request found. Please request a new code.'
      });
    }

    if (new Date() > new Date(user.emailChangeOtpExpires)) {
      user.emailChangeOtpHash = null;
      user.emailChangeOtpExpires = null;
      user.pendingNewEmail = null;
      await saveUserRecord(user);
      return res.status(400).json({
        success: false,
        error: 'Verification code has expired. Please send a new code.'
      });
    }

    const isMatch = await bcrypt.compare(String(code).trim(), user.emailChangeOtpHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        error: 'Invalid verification code. Please check and try again.'
      });
    }

    const updatedEmail = user.pendingNewEmail;
    user.email = updatedEmail;
    user.emailVerified = true;
    user.emailChangeOtpHash = null;
    user.emailChangeOtpExpires = null;
    user.pendingNewEmail = null;

    await saveUserRecord(user);

    return res.json({
      success: true,
      message: 'Email address verified and updated successfully',
      email: updatedEmail
    });
  } catch (err) {
    console.error('[PROFILE] verify email update error:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to verify email update'
    });
  }
});

// ------------------------------------------------------------------------------
// DELETE ACCOUNT: DELETE /api/profile/delete
// ------------------------------------------------------------------------------
router.delete('/delete', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { password, confirmUsername } = req.body;

    if (!confirmUsername || confirmUsername.trim().toLowerCase() !== user.username.toLowerCase()) {
      return res.status(400).json({
        success: false,
        error: 'Confirmation codename does not match active operator.'
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        error: 'Password encryption key is required for deletion authorization.'
      });
    }

    // Verify password with bcrypt
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'ACCESS DENIED: Invalid encryption key.'
      });
    }

    // Delete user from MongoDB if connected
    if (mongoose.connection.readyState === 1 && user._id) {
      await User.findByIdAndDelete(user._id);
    }

    // Also remove from fallback file
    const users = getFallbackUsers();
    const filtered = users.filter(
      (u) => (u.id && u.id !== user.id) && (u.username && u.username.toLowerCase() !== user.username.toLowerCase())
    );
    saveFallbackUsers(filtered);

    return res.json({
      success: true,
      message: 'Operator account and security telemetry permanently purged.'
    });
  } catch (err) {
    console.error('[PROFILE] delete account error:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete operator account'
    });
  }
});

// ------------------------------------------------------------------------------
// 2. SEND OTP: POST /api/profile/password/send-otp
// ------------------------------------------------------------------------------
router.post('/password/send-otp', requireAuth, async (req, res) => {
  try {
    const user = req.operator;

    // Look up the registered email directly from the user's database record
    const targetEmail = user.email;
    if (!targetEmail) {
      return res.status(400).json({
        success: false,
        error: 'No registered email address associated with this operator record.'
      });
    }

    const now = Date.now();

    // 1. Cooldown check: allow a new code only after 30 seconds
    if (user.lastProfileOtpRequestedAt) {
      const msSinceLast = now - new Date(user.lastProfileOtpRequestedAt).getTime();
      if (msSinceLast < 30 * 1000) {
        const remainingSec = Math.ceil((30 * 1000 - msSinceLast) / 1000);
        return res.status(429).json({
          success: false,
          error: `Please wait ${remainingSec}s before requesting a new verification code.`,
          cooldownRemaining: remainingSec
        });
      }
    }

    // 2. Hourly rate limit: Limit to 5 requests per hour per user
    const oneHourMs = 60 * 60 * 1000;
    if (
      !user.profileOtpFirstRequestHour ||
      now - new Date(user.profileOtpFirstRequestHour).getTime() > oneHourMs
    ) {
      user.profileOtpFirstRequestHour = new Date(now);
      user.profileOtpRequestsCount = 1;
    } else {
      if ((user.profileOtpRequestsCount || 0) >= 5) {
        return res.status(429).json({
          success: false,
          error: 'Rate limit exceeded: maximum 5 verification requests per hour. Please try again later.'
        });
      }
      user.profileOtpRequestsCount = (user.profileOtpRequestsCount || 0) + 1;
    }

    // 3. Generate 6-digit code with crypto.randomInt
    const rawCode = crypto.randomInt(100000, 1000000).toString();

    // 4. Store only its bcrypt hash with a 5-minute expiry and attempts = 0
    const salt = await bcrypt.genSalt(10);
    const codeHash = await bcrypt.hash(rawCode, salt);

    user.profileOtpHash = codeHash;
    user.profileOtpExpires = new Date(now + 5 * 60 * 1000); // 5 minutes
    user.profileOtpAttempts = 0;
    user.lastProfileOtpRequestedAt = new Date(now);

    // 5. Email the code using Nodemailer Gmail SMTP
    try {
      const emailHtml = getProfilePasswordOtpEmailHtml(rawCode);
      await sendMail(targetEmail, 'Your password change code', emailHtml);
    } catch (mailError) {
      console.error('[PROFILE] Email transmission error: ' + (mailError.message || 'SMTP dispatch failed'));
      // If sending fails, return a clear error and do NOT claim the code was sent!
      return res.status(500).json({
        success: false,
        error: 'Failed to send verification code email. Please check server configuration or retry.'
      });
    }

    // Save updated user record ONLY after email dispatch succeeds
    await saveUserRecord(user);

    // Response must NEVER include the code itself
    return res.json({
      success: true,
      message: 'Code sent to your registered email'
    });
  } catch (error) {
    console.error('[PROFILE] send-otp error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Failed to process verification code request.'
    });
  }
});

// ------------------------------------------------------------------------------
// 3. VERIFY OTP: POST /api/profile/password/verify-otp
// ------------------------------------------------------------------------------
router.post('/password/verify-otp', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        error: '6-digit verification code is required.'
      });
    }

    const cleanCode = String(code).trim();

    if (!user.profileOtpHash || !user.profileOtpExpires) {
      return res.status(400).json({
        success: false,
        error: 'No active verification code found. Please request a new code.'
      });
    }

    const now = new Date();

    // Check expiry (5 minutes)
    if (now > new Date(user.profileOtpExpires)) {
      user.profileOtpHash = null;
      user.profileOtpExpires = null;
      user.profileOtpAttempts = 0;
      await saveUserRecord(user);

      return res.status(400).json({
        success: false,
        error: 'Code expired. Send a new one.',
        expired: true
      });
    }

    // Compare code against stored bcrypt hash
    const isMatch = await bcrypt.compare(cleanCode, user.profileOtpHash);

    if (!isMatch) {
      user.profileOtpAttempts = (user.profileOtpAttempts || 0) + 1;

      // Maximum of 5 attempts: invalidate code and require a new one
      if (user.profileOtpAttempts >= 5) {
        user.profileOtpHash = null;
        user.profileOtpExpires = null;
        user.profileOtpAttempts = 0;
        await saveUserRecord(user);

        return res.status(400).json({
          success: false,
          error: 'Maximum attempts exceeded. Code invalidated. Send a new one.',
          attemptsLeft: 0,
          invalidated: true
        });
      }

      await saveUserRecord(user);
      const attemptsLeft = 5 - user.profileOtpAttempts;

      return res.status(400).json({
        success: false,
        error: `Wrong code, ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left`,
        attemptsLeft
      });
    }

    // On success: return short-lived reset token (JWT, 10 minutes, purpose "password-change", tied to user id)
    const resetToken = jwt.sign(
      {
        userId: user._id ? user._id.toString() : user.id,
        username: user.username,
        email: user.email,
        purpose: 'password-change'
      },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    // Reset attempt counter
    user.profileOtpAttempts = 0;
    await saveUserRecord(user);

    return res.json({
      success: true,
      message: 'Code verified successfully',
      resetToken
    });
  } catch (error) {
    console.error('[PROFILE] verify-otp error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'OTP verification failed due to a server error.'
    });
  }
});

// ------------------------------------------------------------------------------
// 4. CHANGE PASSWORD: POST /api/profile/password/change
// ------------------------------------------------------------------------------
router.post('/password/change', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    const { resetToken, newPassword, confirmPassword } = req.body;

    // Require valid reset token
    if (!resetToken) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Valid verification reset token is required.'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch (jwtErr) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Reset session expired or invalid. Please verify code again.'
      });
    }

    if (!decoded || decoded.purpose !== 'password-change') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Invalid authorization token purpose.'
      });
    }

    // Verify token is tied to this user
    const currentId = user._id ? user._id.toString() : user.id;
    if (decoded.userId && decoded.userId !== currentId && decoded.username !== user.username) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Reset token does not belong to the active operator.'
      });
    }

    // Validate new password (minimum 8 characters)
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters long.'
      });
    }

    if (confirmPassword && confirmPassword !== newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Passwords do not match.'
      });
    }

    // Save bcrypt hash of new password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    // Clear all OTP fields
    user.profileOtpHash = null;
    user.profileOtpExpires = null;
    user.profileOtpAttempts = 0;

    // Invalidate other sessions
    user.sessionVersion = (user.sessionVersion || 1) + 1;

    await saveUserRecord(user);

    // Send confirmation email asynchronously
    (async () => {
      try {
        const confirmEmailHtml = getPasswordChangedEmailHtml();
        await sendMail(user.email, 'Your password was changed', confirmEmailHtml);
      } catch (err) {
        console.error('[PROFILE] Password change confirmation email dispatch failed:', err.message || err);
      }
    })();

    return res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('[PROFILE] change-password error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Password change failed due to a server error.'
    });
  }
});

module.exports = router;
