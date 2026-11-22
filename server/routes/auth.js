/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - AUTH ROUTER (routes/auth.js)
 * Endpoints:
 * - POST /api/auth/register (hashes password, saves user, dispatches welcome email)
 * - POST /api/auth/login (verifies credentials, supports demo + DB users)
 * - POST /api/auth/forgot (crypto.randomInt 6-digit OTP, bcrypt hash, 10m expiry, email)
 * - POST /api/auth/verify-otp (validates OTP, 5 wrong attempts max, issues JWT reset token)
 * - POST /api/auth/reset-password (requires JWT reset token, updates password, confirmation email)
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const { sendMail } = require('../utils/mailer');
const {
  getWelcomeEmailHtml,
  getForgotOtpEmailHtml,
  getPasswordChangedEmailHtml
} = require('../utils/emailTemplates');
const { recoveryRateLimiter } = require('../middleware/rateLimiter');

// ------------------------------------------------------------------------------
// 1. REGISTER: POST /api/auth/register
// ------------------------------------------------------------------------------
router.post('/register', async (req, res) => {
  try {
    const { fullname, username, email, password } = req.body;

    // Validation
    if (!fullname || !username || !email || !password) {
      return res.status(400).json({
        success: false,
        error: 'All fields are required'
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters long'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid email address format'
      });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    // Disallow reserved admin username
    if (cleanUsername === 'admin') {
      return res.status(400).json({
        success: false,
        error: 'Codename admin is reserved for root authority'
      });
    }

    // Check existing username or email
    const existingUser = await User.findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }]
    });

    if (existingUser) {
      if (existingUser.username === cleanUsername) {
        return res.status(409).json({
          success: false,
          error: 'Codename already taken in security registry'
        });
      }
      return res.status(409).json({
        success: false,
        error: 'An account with this email already exists'
      });
    }

    // Hash password with bcrypt (salt rounds = 10)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create and save user
    const newUser = new User({
      fullname: fullname.trim(),
      username: cleanUsername,
      email: cleanEmail,
      password: hashedPassword
    });

    await newUser.save();

    // Dispatch welcome email asynchronously without blocking registration response
    (async () => {
      try {
        const emailHtml = getWelcomeEmailHtml(
          newUser.fullname,
          newUser.username,
          newUser.email,
          process.env.CLIENT_ORIGIN || 'http://localhost:5000'
        );
        await sendMail(newUser.email, 'Welcome to Cyber Malware Simulator', emailHtml);
      } catch (err) {
        console.error('[AUTH] Welcome email dispatch failed: ' + (err.message || 'error'));
      }
    })();

    return res.status(201).json({
      success: true,
      message: 'Operator enrolled successfully',
      user: {
        fullname: newUser.fullname,
        username: newUser.username,
        email: newUser.email
      }
    });
  } catch (error) {
    console.error('[AUTH] Registration error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Registration failed due to a server error'
    });
  }
});

// ------------------------------------------------------------------------------
// 2. LOGIN: POST /api/auth/login
// ------------------------------------------------------------------------------
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: 'Username and password are required'
      });
    }

    const cleanInput = username.trim().toLowerCase();

    // Check demo administrator credentials
    if (cleanInput === 'admin') {
      if (password === 'cyber123') {
        const token = jwt.sign(
          { username: 'admin', role: 'admin' },
          process.env.JWT_SECRET || 'cyber-secret-demo',
          { expiresIn: '2h' }
        );
        return res.json({
          success: true,
          message: 'Access granted',
          token,
          user: {
            username: 'admin',
            fullname: 'System Admin',
            email: 'admin@cybersim.local'
          }
        });
      } else {
        return res.status(401).json({
          success: false,
          error: 'ACCESS DENIED: Invalid encryption key'
        });
      }
    }

    // Lookup user in MongoDB
    const user = await User.findOne({
      $or: [{ username: cleanInput }, { email: cleanInput }]
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Account not found. Create a new account.'
      });
    }

    // Compare bcrypt password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: 'ACCESS DENIED: Invalid encryption key'
      });
    }

    const token = jwt.sign(
      { id: user._id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    return res.json({
      success: true,
      message: 'Access granted',
      token,
      user: {
        fullname: user.fullname,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    console.error('[AUTH] Login error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Login failed due to a server error'
    });
  }
});

// ------------------------------------------------------------------------------
// 3. FORGOT PASSWORD: POST /api/auth/forgot
// ------------------------------------------------------------------------------
router.post('/forgot', recoveryRateLimiter, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Communication relay email is required'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    // Enforce 30-second cooldown per email if requested recently
    if (user && user.lastResetRequestedAt) {
      const msSinceLast = Date.now() - new Date(user.lastResetRequestedAt).getTime();
      if (msSinceLast < 30 * 1000) {
        const secondsRemaining = Math.ceil((30 * 1000 - msSinceLast) / 1000);
        return res.status(429).json({
          success: false,
          error: `Please wait ${secondsRemaining}s before requesting a new verification code`
        });
      }
    }

    if (user) {
      // Generate secure 6-digit random code using crypto.randomInt
      const rawCode = crypto.randomInt(100000, 1000000).toString();

      // Store only the bcrypt hash with 10-minute expiry
      const salt = await bcrypt.genSalt(10);
      const codeHash = await bcrypt.hash(rawCode, salt);

      user.resetCodeHash = codeHash;
      user.resetCodeExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      user.resetAttempts = 0;
      user.lastResetRequestedAt = new Date();
      await user.save();

      // Send code email
      (async () => {
        try {
          const emailHtml = getForgotOtpEmailHtml(rawCode);
          await sendMail(user.email, 'Your access key reset code', emailHtml);
        } catch (err) {
          console.error('[AUTH] Forgot code email dispatch failed: ' + (err.message || 'error'));
        }
      })();
    }

    // Always return identical response whether or not user exists to prevent email enumeration
    return res.json({
      success: true,
      message: 'If this email is registered, a code has been sent'
    });
  } catch (error) {
    console.error('[AUTH] Forgot error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Recovery initiation failed'
    });
  }
});

// ------------------------------------------------------------------------------
// 4. VERIFY OTP: POST /api/auth/verify-otp
// ------------------------------------------------------------------------------
router.post('/verify-otp', recoveryRateLimiter, async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        error: 'Email and 6-digit verification code are required'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.toString().trim();

    const user = await User.findOne({ email: cleanEmail });

    if (!user || !user.resetCodeHash || !user.resetCodeExpires) {
      return res.status(400).json({
        success: false,
        error: 'No active recovery request found. Request a new code.'
      });
    }

    // Check expiry
    if (new Date() > new Date(user.resetCodeExpires)) {
      user.resetCodeHash = null;
      user.resetCodeExpires = null;
      user.resetAttempts = 0;
      await user.save();
      return res.status(400).json({
        success: false,
        error: 'Code expired. Request a new one.'
      });
    }

    // Compare code against stored bcrypt hash
    const isMatch = await bcrypt.compare(cleanCode, user.resetCodeHash);

    if (!isMatch) {
      user.resetAttempts = (user.resetAttempts || 0) + 1;

      // Invalidate code after 5 wrong attempts
      if (user.resetAttempts >= 5) {
        user.resetCodeHash = null;
        user.resetCodeExpires = null;
        user.resetAttempts = 0;
        await user.save();

        return res.status(400).json({
          success: false,
          error: 'Too many wrong attempts. Code invalidated. Request a new one.',
          invalidated: true,
          attemptsRemaining: 0
        });
      }

      await user.save();
      const remaining = 5 - user.resetAttempts;
      return res.status(400).json({
        success: false,
        error: 'Wrong code. Try again.',
        attemptsRemaining: remaining
      });
    }

    // Code verified: issue short-lived JWT reset token (10 minutes, purpose: "reset")
    const resetToken = jwt.sign(
      {
        id: user._id,
        email: user.email,
        purpose: 'reset'
      },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    // Reset attempt counter
    user.resetAttempts = 0;
    await user.save();

    return res.json({
      success: true,
      message: 'Code verified successfully',
      resetToken
    });
  } catch (error) {
    console.error('[AUTH] OTP verification error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Verification failed due to a server error'
    });
  }
});

// ------------------------------------------------------------------------------
// 5. RESET PASSWORD: POST /api/auth/reset-password
// ------------------------------------------------------------------------------
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (!resetToken || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Reset token and new encryption key are required'
      });
    }

    // Require and verify reset token
    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch (jwtErr) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Reset session expired or invalid. Please verify code again.'
      });
    }

    if (!decoded || decoded.purpose !== 'reset') {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Invalid authorization token purpose.'
      });
    }

    // Validate password (min 8 characters)
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New encryption key must be at least 8 characters long'
      });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Operator record not found'
      });
    }

    // Hash new password and clear all OTP fields
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.resetCodeHash = null;
    user.resetCodeExpires = null;
    user.resetAttempts = 0;
    await user.save();

    // Send confirmation email
    (async () => {
      try {
        const emailHtml = getPasswordChangedEmailHtml();
        await sendMail(user.email, 'Your password was changed', emailHtml);
      } catch (err) {
        console.error('[AUTH] Confirmation email dispatch failed: ' + (err.message || 'error'));
      }
    })();

    return res.json({
      success: true,
      message: 'Access key updated successfully'
    });
  } catch (error) {
    console.error('[AUTH] Password reset error: ' + (error.message || 'internal error'));
    return res.status(500).json({
      success: false,
      error: 'Password reset failed due to a server error'
    });
  }
});

module.exports = router;
