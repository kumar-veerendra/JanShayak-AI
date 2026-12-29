/**
 * Gap 9: Lightweight In-Memory Rate Limiter Middleware (Zero External Dependencies)
 */
const ApiError = require('../utils/ApiError');

function createRateLimiter({ windowMs = 60 * 1000, max = 120, message = 'Too many requests, please try again shortly.' } = {}) {
  const hits = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);
  if (timer.unref) timer.unref();

  return (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const key = `${ip}:${req.baseUrl}`;
    const now = Date.now();
    const record = hits.get(key);

    if (!record || record.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    record.count += 1;
    if (record.count > max) {
      return next(new ApiError(429, message));
    }

    return next();
  };
}

module.exports = { createRateLimiter };
