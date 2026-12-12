import { randomBytes } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models/User.js';
import { HttpError } from './errors.js';

export async function requireAuth(req, res, next) {
  const { userId, sessionVersion } = req.session;
  const user = userId && (await User.findById(userId));
  if (!user || user.sessionVersion !== sessionVersion) {
    throw new HttpError(401, 'Please log in to continue');
  }
  req.user = user;
  next();
}

export function getCsrfToken(req) {
  req.session.csrfToken ??= randomBytes(32).toString('hex');
  return req.session.csrfToken;
}

// State-changing requests must repeat the session's token in a header, which
// another website cannot read or send.
export function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const token = req.get('X-CSRF-Token');
  if (!token || token !== req.session.csrfToken) {
    throw new HttpError(403, 'Your security token is missing or expired. Refresh and try again.');
  }
  next();
}

// shortcut: counts live in memory, use a shared store when running several servers
export function limitAttempts(limit, { onlyFailures = false } = {}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: onlyFailures,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler() {
      throw new HttpError(429, 'Too many attempts. Please wait 15 minutes and try again.');
    },
  });
}
