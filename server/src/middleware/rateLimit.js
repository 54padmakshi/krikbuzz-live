const buckets = new Map(); // userId -> number[] (timestamps in ms)

export function chatRateLimit(req, res, next) {
  const userId = req.user?.id || req.ip;
  const now = Date.now();
  const windowMs = 10_000;
  const maxRequests = 5;

  const timestamps = (buckets.get(userId) || []).filter((ts) => now - ts < windowMs);

  if (timestamps.length >= maxRequests) {
    return res.status(429).json({
      error: 'Rate limit exceeded: max 5 messages per 10 seconds.',
    });
  }

  timestamps.push(now);
  buckets.set(userId, timestamps);
  next();
}