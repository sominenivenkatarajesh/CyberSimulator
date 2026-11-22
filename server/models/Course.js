/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - COURSE MODEL (models/Course.js)
 * Defines courses, chapters, lesson content, exercises, practical questions,
 * and simulator scenario references.
 * ==============================================================================
 */

const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema({
  id: { type: String, required: true },
  order: { type: Number, required: true },
  question: { type: String, required: true },
  type: { type: String, enum: ['multiple-choice', 'drag-match'], default: 'multiple-choice' },
  options: [{ type: String, required: true }],
  // correctOption is stored securely on the server and stripped from client queries
  correctOption: { type: Number, required: true },
  explanation: { type: String, required: true }
}, { _id: false });

const practicalQuestionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  order: { type: Number, required: true },
  prompt: { type: String, required: true },
  evidenceContext: {
    type: { type: String, enum: ['processes', 'network', 'headers', 'logs', 'filesystem'], default: 'processes' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  choices: [{ type: String, required: true }],
  // correctChoice is stored securely on the server and stripped from client queries
  correctChoice: { type: Number, required: true },
  explanation: { type: String, required: true }
}, { _id: false });

const chapterSchema = new mongoose.Schema({
  id: { type: String, required: true },
  slug: { type: String, required: true },
  title: { type: String, required: true },
  order: { type: Number, required: true },
  parTimeSeconds: { type: Number, required: true, default: 180 },
  lesson: {
    title: { type: String, required: true },
    content: { type: String, required: true },
    diagramType: { type: String, default: 'flow' },
    realWorldExample: { type: String, required: true },
    keyTakeaways: [{ type: String, required: true }]
  },
  exercises: [exerciseSchema],
  practicalQuestions: [practicalQuestionSchema],
  simulator: {
    scenarioId: { type: String, required: true },
    title: { type: String, required: true },
    story: { type: String, required: true },
    objectives: [{ type: String, required: true }],
    tools: [{ type: String, required: true }],
    skills: [{ type: String, required: true }],
    defaultDifficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' }
  }
}, { _id: false });

const courseSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      required: true
    },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner'
    },
    order: {
      type: Number,
      required: true,
      default: 1
    },
    estimatedMinutes: {
      type: Number,
      default: 45
    },
    badgeName: {
      type: String,
      default: 'Malware Scholar'
    },
    chapters: [chapterSchema]
  },
  {
    timestamps: true
  }
);

courseSchema.index({ order: 1 });

module.exports = mongoose.models.Course || mongoose.model('Course', courseSchema);
