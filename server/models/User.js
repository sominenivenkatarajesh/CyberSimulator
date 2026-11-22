/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - USER MODEL (models/User.js)
 * Mongoose schema for operators, credential hashes, and OTP recovery state.
 * ==============================================================================
 */

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullname: {
      type: String,
      required: true,
      trim: true
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    password: {
      type: String,
      required: true
    },
    registeredAt: {
      type: Date,
      default: Date.now
    },
    phone: {
      type: String,
      default: ''
    },
    avatar: {
      type: String,
      default: ''
    },
    operatorId: {
      type: String,
      default: ''
    },
    simulationsCompleted: {
      type: Number,
      default: 0
    },
    score: {
      type: Number,
      default: 0
    },
    emailVerified: {
      type: Boolean,
      default: true
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false
    },
    lastPasswordChange: {
      type: Date,
      default: Date.now
    },
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      securityAlerts: { type: Boolean, default: true },
      soundEffects: { type: Boolean, default: true },
      themeAccent: { type: String, default: 'cyan' },
      matrixRain: { type: Boolean, default: true }
    },
    emailChangeOtpHash: {
      type: String,
      default: null
    },
    emailChangeOtpExpires: {
      type: Date,
      default: null
    },
    pendingNewEmail: {
      type: String,
      default: null
    },
    // Forgot Password OTP Fields
    resetCodeHash: {
      type: String,
      default: null
    },
    resetCodeExpires: {
      type: Date,
      default: null
    },
    resetAttempts: {
      type: Number,
      default: 0
    },
    lastResetRequestedAt: {
      type: Date,
      default: null
    },
    // Profile Password OTP Rotation Fields
    profileOtpHash: {
      type: String,
      default: null
    },
    profileOtpExpires: {
      type: Date,
      default: null
    },
    profileOtpAttempts: {
      type: Number,
      default: 0
    },
    lastProfileOtpRequestedAt: {
      type: Date,
      default: null
    },
    profileOtpRequestsCount: {
      type: Number,
      default: 0
    },
    profileOtpFirstRequestHour: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('User', userSchema);
