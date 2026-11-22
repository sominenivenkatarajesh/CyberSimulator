/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - PROGRESS MODEL (models/Progress.js)
 * Tracks user course unlocks, completed chapters, best scores, and badges.
 * ==============================================================================
 */

const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema(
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
    completedChapters: [
      {
        type: String
      }
    ],
    // Map of chapterId -> { bestScore, bestTime, bestAccuracy, attemptsCount, lastCompletedAt }
    bestByChapter: {
      type: Map,
      of: new mongoose.Schema({
        bestScore: { type: Number, default: 0 },
        bestTime: { type: Number, default: 0 },
        bestAccuracy: { type: Number, default: 0 },
        attemptsCount: { type: Number, default: 1 },
        lastCompletedAt: { type: Date, default: Date.now }
      }, { _id: false }),
      default: {}
    },
    totalCourseScore: {
      type: Number,
      default: 0
    },
    badges: [
      {
        id: String,
        name: String,
        earnedAt: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: true
  }
);

progressSchema.index({ userId: 1, courseId: 1 }, { unique: true });
progressSchema.index({ courseId: 1, totalCourseScore: -1 });

module.exports = mongoose.models.Progress || mongoose.model('Progress', progressSchema);
