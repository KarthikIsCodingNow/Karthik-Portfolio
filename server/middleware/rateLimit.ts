import rateLimit from 'express-rate-limit';

export function buildAuthRateLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 15,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Too many authentication attempts. Please try again later.',
    },
  });
}

export function buildApiRateLimiter() {
  return rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
  });
}

export function buildPublicRateLimiter() {
  return rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
  });
}
