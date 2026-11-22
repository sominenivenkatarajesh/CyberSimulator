/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - COURSES & CHAPTERS ROUTER (routes/courses.js)
 * REST API for Course-based Learning Platform
 *
 * SAFETY RULES & SECURITY CONSTRAINTS:
 * 1. Correct answers (correctOption, correctChoice) are KEPT ON THE SERVER ONLY.
 *    Client GET endpoints strip answers before transmitting.
 * 2. Exercises submission evaluates responses on the server and returns correctness
 *    and explanations only after submission.
 * 3. Anti-cheat: Simulation completion verifies student actions, timestamps, and
 *    calculates real scores on the server. Never trust client-sent scores.
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const Course = require('../models/Course');
const Attempt = require('../models/Attempt');
const Progress = require('../models/Progress');
const User = require('../models/User');
const { ALL_COURSES, malwareFundamentalsCourse } = require('../seed/allCourses');

// In-memory fallback state for offline / demo mode
const memoryProgress = new Map();

// Starter courses catalog definitions for full visual breadth
const STARTER_COURSES = [
  {
    slug: 'malware-fundamentals',
    title: 'Malware Fundamentals',
    description: 'Understand what malware is, how different variants operate, how infections spread, and master containment and response in safe closed sandboxes.',
    level: 'Beginner',
    order: 1,
    estimatedMinutes: 45,
    chaptersCount: 3
  },
  {
    slug: 'ransomware-defense',
    title: 'Ransomware Defense',
    description: 'Deep-dive into cryptographic locker worms, lateral spread over SMB shares, memory killswitches, and air-gapped backup snapshot restoration.',
    level: 'Intermediate',
    order: 2,
    estimatedMinutes: 60,
    chaptersCount: 3
  },
  {
    slug: 'phishing-and-social-engineering',
    title: 'Phishing and Social Engineering',
    description: 'Dissect homograph domains, deceptive email headers, credential harvesting portals, session hijacking, and out-of-band verification procedures.',
    level: 'Beginner',
    order: 3,
    estimatedMinutes: 40,
    chaptersCount: 3
  },
  {
    slug: 'trojans-worms-and-botnets',
    title: 'Trojans, Worms and Botnets',
    description: 'Track rogue droppers, network self-replication, C2 heartbeat beacons, botmaster takedowns, and sinkhole routing techniques.',
    level: 'Intermediate',
    order: 4,
    estimatedMinutes: 55,
    chaptersCount: 3
  },
  {
    slug: 'incident-response-basics',
    title: 'Incident Response Basics',
    description: 'Master the 5 core IR phases: Identify anomalous vectors, Contain active spread, Eradicate payloads, Recover clean services, and Review post-mortems.',
    level: 'Advanced',
    order: 5,
    estimatedMinutes: 70,
    chaptersCount: 4
  }
];

// ------------------------------------------------------------------------------
// AUTHENTICATION MIDDLEWARE
// ------------------------------------------------------------------------------
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    let token = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }

    const operatorUsername = req.headers['x-operator-username'] || req.body.activeUsername || req.query.username;
    let userIdentifier = null;

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        userIdentifier = decoded.id || decoded.username || decoded.email;
      } catch (jwtErr) {
        // Fall back to operator username header if provided
      }
    }

    if (!userIdentifier && operatorUsername) {
      userIdentifier = operatorUsername;
    }

    if (!userIdentifier) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please log in.'
      });
    }

    let user = null;
    if (mongoose.connection.readyState === 1) {
      if (mongoose.Types.ObjectId.isValid(userIdentifier)) {
        user = await User.findById(userIdentifier);
      }
      if (!user) {
        const clean = String(userIdentifier).trim().toLowerCase();
        user = await User.findOne({ $or: [{ username: clean }, { email: clean }] });
      }
    }

    if (!user) {
      // Ephemeral fallback user object for demo/offline sessions
      user = {
        _id: new mongoose.Types.ObjectId('65f000000000000000000001'),
        username: String(userIdentifier).toLowerCase(),
        fullname: String(userIdentifier),
        email: `${String(userIdentifier).toLowerCase()}@cybersim.local`
      };
    }

    req.operator = user;
    next();
  } catch (error) {
    console.error('[COURSES] Auth middleware error:', error.message);
    return res.status(500).json({ success: false, error: 'Authentication processing failure' });
  }
}

// ------------------------------------------------------------------------------
// 1. GET ALL COURSES: GET /api/courses
// Returns all courses with learner's progress rings, rank, and completion state.
// ------------------------------------------------------------------------------
router.get('/', requireAuth, async (req, res) => {
  try {
    const user = req.operator;
    let dbCourses = [];
    if (mongoose.connection.readyState === 1) {
      try {
        dbCourses = await Course.find({}).sort({ order: 1 }).lean();
      } catch (e) {
        dbCourses = ALL_COURSES;
      }
    } else {
      dbCourses = ALL_COURSES;
    }

    // Map each starter course with database course data if available
    const coursesList = await Promise.all(
      STARTER_COURSES.map(async (starter) => {
        const fullCourse = dbCourses.find((c) => c.slug === starter.slug);
        const chaptersCount = fullCourse ? fullCourse.chapters.length : starter.chaptersCount;

        // Fetch user progress for this course
        let progress = null;
        if (mongoose.connection.readyState === 1 && user._id) {
          try {
            progress = await Progress.findOne({ userId: user._id, courseId: starter.slug }).lean();
          } catch (e) {}
        }
        if (!progress) {
          const memKey = `${user.username || 'operator'}_${starter.slug}`;
          progress = memoryProgress.get(memKey) || null;
        }

        const completedChapters = progress ? progress.completedChapters : [];
        const percent = Math.round((completedChapters.length / chaptersCount) * 100);

        // Calculate user's course rank among all learners
        let courseRank = 1;
        if (mongoose.connection.readyState === 1 && progress && progress.totalCourseScore > 0) {
          try {
            const higherScores = await Progress.countDocuments({
              courseId: starter.slug,
              totalCourseScore: { $gt: progress.totalCourseScore }
            });
            courseRank = higherScores + 1;
          } catch (e) {}
        }

        return {
          slug: starter.slug,
          title: starter.title,
          description: starter.description,
          level: starter.level,
          order: starter.order,
          estimatedMinutes: starter.estimatedMinutes,
          chaptersCount,
          completedCount: completedChapters.length,
          progressPercent: percent,
          userCourseRank: courseRank,
          totalCourseScore: progress ? progress.totalCourseScore : 0,
          isComplete: completedChapters.length >= chaptersCount && chaptersCount > 0
        };
      })
    );

    return res.json({
      success: true,
      courses: coursesList
    });
  } catch (err) {
    console.error('[COURSES] GET / error:', err);
    return res.status(500).json({ success: false, error: 'Failed to retrieve courses catalog' });
  }
});

// ------------------------------------------------------------------------------
// 2. GET COURSE BY SLUG: GET /api/courses/:slug
// Returns course overview and chapter list.
// CRITICAL: Strips correctOption and correctChoice so answers are NEVER leaked!
// ------------------------------------------------------------------------------
router.get('/:slug', requireAuth, async (req, res) => {
  try {
    const { slug } = req.params;
    const user = req.operator;

    let course = null;
    if (mongoose.connection.readyState === 1) {
      try {
        course = await Course.findOne({ slug }).lean();
      } catch (e) {}
    }

    if (!course) {
      course = ALL_COURSES.find((c) => c.slug === slug) || null;
    }

    // If course isn't in DB yet, create fallback structure
    if (!course) {
      const starter = STARTER_COURSES.find((c) => c.slug === slug);
      if (!starter) {
        return res.status(404).json({ success: false, error: 'Course not found' });
      }
      course = {
        slug: starter.slug,
        title: starter.title,
        description: starter.description,
        level: starter.level,
        order: starter.order,
        estimatedMinutes: starter.estimatedMinutes,
        chapters: []
      };
    }

    // Get user progress
    let progress = null;
    if (mongoose.connection.readyState === 1 && user._id) {
      try {
        progress = await Progress.findOne({ userId: user._id, courseId: slug }).lean();
      } catch (e) {}
    }
    if (!progress) {
      const memKey = `${user.username || 'operator'}_${slug}`;
      progress = memoryProgress.get(memKey) || null;
    }

    const completedSet = new Set(progress ? progress.completedChapters : []);
    const bestByChapter = progress ? (progress.bestByChapter || {}) : {};

    // Map chapters and determine unlock status:
    // Chapter 1 is always unlocked. Next chapter unlocks ONLY if previous chapter is completed!
    let previousChapterCompleted = true;

    const sanitizedChapters = course.chapters.map((ch, index) => {
      const isCompleted = completedSet.has(ch.id);
      const isUnlocked = index === 0 || previousChapterCompleted;
      previousChapterCompleted = isCompleted;

      const bestData = bestByChapter[ch.id] || null;

      // SANITIZE: Strip correctOption from exercises and correctChoice from practicalQuestions
      const safeExercises = (ch.exercises || []).map((ex) => ({
        id: ex.id,
        order: ex.order,
        question: ex.question,
        type: ex.type,
        options: ex.options
        // correctOption and explanation are STRIPPED until submission!
      }));

      const safePractical = (ch.practicalQuestions || []).map((pq) => ({
        id: pq.id,
        order: pq.order,
        prompt: pq.prompt,
        evidenceContext: pq.evidenceContext,
        choices: pq.choices
        // correctChoice and explanation are STRIPPED until submission!
      }));

      let status = 'Locked';
      if (isCompleted) status = 'Completed';
      else if (isUnlocked) status = bestData ? 'In progress' : 'Start';

      return {
        id: ch.id,
        slug: ch.slug,
        title: ch.title,
        order: ch.order,
        parTimeSeconds: ch.parTimeSeconds,
        status,
        isUnlocked,
        isCompleted,
        bestTime: bestData ? bestData.bestTime : null,
        bestAccuracy: bestData ? bestData.bestAccuracy : null,
        bestScore: bestData ? bestData.bestScore : null,
        lesson: ch.lesson,
        exercises: safeExercises,
        practicalQuestions: safePractical,
        simulator: ch.simulator
      };
    });

    const percent = Math.round((completedSet.size / (course.chapters.length || 1)) * 100);

    return res.json({
      success: true,
      course: {
        slug: course.slug,
        title: course.title,
        description: course.description,
        level: course.level,
        order: course.order,
        estimatedMinutes: course.estimatedMinutes,
        progressPercent: percent,
        completedCount: completedSet.size,
        chaptersCount: course.chapters.length,
        chapters: sanitizedChapters
      }
    });
  } catch (err) {
    console.error('[COURSES] GET /:slug error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch course details' });
  }
});

module.exports = router;
module.exports.memoryProgress = memoryProgress;
