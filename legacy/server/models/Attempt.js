/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - ATTEMPT MODEL (models/Attempt.js)
 * Records verified chapter completions, client actions, scores, and timings.
 * Indexed for fast leaderboard lookups.
 * ==============================================================================
 */

const mongoose = require('mongoose');

const attemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    username: {
      type: String,
      required: true,
      lowercase: true,
      index: true
    },
    courseId: {
      type: String,
      required: true,
      index: true
    },
    chapterId: {
      type: String,
      required: true,
      index: true
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true
    },
    timeSeconds: {
      type: Number,
      required: true
    },
    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 1000,
      index: true
    },
    mistakes: {
      type: Number,
      default: 0
    },
    hintsUsed: {
      type: Number,
      default: 0
    },
    topicScores: {
      detection: { type: Number, default: 0 },
      containment: { type: Number, default: 0 },
      eradication: { type: Number, default: 0 },
      recovery: { type: Number, default: 0 },
      knowledge: { type: Number, default: 0 }
    },
    actionsLog: [
      {
        t: Number,
        action: String,
        target: String,
        valid: Boolean
      }
    ],
    completed: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Compound indexes for leaderboard queries
attemptSchema.index({ chapterId: 1, difficulty: 1, score: -1, timeSeconds: 1 });
attemptSchema.index({ courseId: 1, userId: 1, score: -1 });
attemptSchema.index({ createdAt: -1 });

module.exports = mongoose.models.Attempt || mongoose.model('Attempt', attemptSchema);
