import { Request, Response, NextFunction } from 'express';
import { AppConfig } from '../config.js';
import { parseCookies } from './auth.js';
import {
  randomToken,
  safeEqual,
  signValue,
  verifySignedValue,
} from '../utils/crypto.js';

export const CSRF_COOKIE_NAME = 'kg_csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function issueCsrfCookie(
  res: Response,
  config: AppConfig,
  token?: string
): string {
  const rawToken = token || randomToken(32);
  const signed = signValue(rawToken, config.csrfSecret);
  res.cookie(CSRF_COOKIE_NAME, signed, {
    httpOnly: false, // Must be readable by same-origin SPA to send X-CSRF-Token header
    secure: config.cookieSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: 1000 * 60 * 60 * 12,
  });
  return rawToken;
}

export function buildRequireCsrf(config: AppConfig) {
  return function requireCsrf(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    const headerToken = req.get('X-CSRF-Token')?.trim();
    const cookies = parseCookies(req.headers.cookie);
    const signedCookie = cookies[CSRF_COOKIE_NAME];

    if (!headerToken || !signedCookie) {
      res.status(403).json({ error: 'Invalid or missing CSRF token' });
      return;
    }

    const cookieToken = verifySignedValue(signedCookie, config.csrfSecret);
    if (!cookieToken || !safeEqual(headerToken, cookieToken)) {
      res.status(403).json({ error: 'Invalid or missing CSRF token' });
      return;
    }

    // If user has an active session, also verify against the session-bound CSRF token
    if (req.user && !safeEqual(headerToken, req.user.csrfToken)) {
      res.status(403).json({ error: 'CSRF session mismatch' });
      return;
    }

    next();
  };
}
