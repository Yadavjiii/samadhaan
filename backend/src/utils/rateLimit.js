// Simple in-memory rate limiter (single-instance deployment). Not distributed-safe;
// if SAMADHANAM ever runs behind multiple app instances this should move to the DB/Redis.

const buckets = new Map(); // key -> array of request timestamps (ms)

function rateLimit({ windowMs, max, keyFn }) {
  return (req, res, next) => {
    const key = (keyFn ? keyFn(req) : req.ip) + ":" + req.baseUrl + req.path;
    const now = Date.now();
    const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) {
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }
    arr.push(now);
    buckets.set(key, arr);
    next();
  };
}

module.exports = { rateLimit };
