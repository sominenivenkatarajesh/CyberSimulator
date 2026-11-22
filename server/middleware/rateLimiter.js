/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - RATE LIMITER (middleware/rateLimiter.js)
 * Enforces security limits on sensitive authentication recovery endpoints.
 * 5 requests per 15 minutes per IP.
 * ==============================================================================
 */

const rateLimit = require('express-rate-limit');

const recoveryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: 'Security rate limit reached. Too many attempts. Try again in 15 minutes.'
    });
  }
});

module.exports = {
  recoveryRateLimiter
};
