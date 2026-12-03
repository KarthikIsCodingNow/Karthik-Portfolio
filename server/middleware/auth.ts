import { Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { sha256Hex } from '../utils/crypto.js';

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: string;
  sessionId: number;
  csrfToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const SESSION_COOKIE_NAME = 'kg_session';

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function buildRequireAuth(db: DatabaseSync) {
  return function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];

    if (!rawToken || rawToken.length < 20) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const sessionRow = db
      .prepare(
        `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
                u.id AS user_id, u.email, u.role, u.locked_until
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
         LIMIT 1`
      )
      .get(tokenHash) as
      | {
          session_id: number;
          csrf_token: string;
          expires_at: string;
          user_id: number;
          email: string;
          role: string;
          locked_until: string | null;
        }
      | undefined;

    if (!sessionRow) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionRow.session_id);
      res.status(401).json({ error: 'Session expired' });
      return;
    }

    if (
      sessionRow.locked_until &&
      new Date(sessionRow.locked_until).getTime() > Date.now()
    ) {
      res.status(403).json({ error: 'Account temporarily locked' });
      return;
    }

    req.user = {
      id: sessionRow.user_id,
      email: sessionRow.email,
      role: sessionRow.role,
      sessionId: sessionRow.session_id,
      csrfToken: sessionRow.csrf_token,
    };

    next();
  };
}

const ROLE_PERMISSIONS: Record<string, Set<string>> = {
  admin: new Set([
    'profile:write',
    'cgpa:write',
    'certificates:write',
    'projects:write',
    'customization:write',
    'audit:read',
    'mfa:manage',
  ]),
};

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required' });
    return;
  }
  next();
}

export function requirePermission(permission: string) {
  return function checkPermission(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const perms = ROLE_PERMISSIONS[req.user.role];
    if (!perms || !perms.has(permission)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}
