import express from 'express';
import { DbClient } from '../db/client.js';
import { AppConfig } from '../config.js';
import {
  SESSION_COOKIE_NAME,
  buildRequireAuth,
  parseCookies,
  requireAdmin,
  requirePermission,
} from '../middleware/auth.js';
import { buildRequireCsrf, issueCsrfCookie } from '../middleware/csrf.js';
import { buildAuthRateLimiter } from '../middleware/rateLimit.js';
import {
  hashPassword,
  randomToken,
  sha256Hex,
  verifyPassword,
} from '../utils/crypto.js';
import {
  buildOtpAuthUri,
  generateTotpSecret,
  verifyTotpCode,
} from '../utils/totp.js';
import { recordAuditEvent } from '../utils/audit.js';
import {
  changePasswordSchema,
  loginSchema,
  mfaDisableSchema,
  resetConfirmSchema,
  resetRequestSchema,
  totpCodeSchema,
} from '../utils/validation.js';
import { logInfo, logWarn } from '../logger.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const SESSION_HOURS = 12;

export function buildAuthRouter(db: DbClient, config: AppConfig) {
  const router = express.Router();
  const requireAuth = buildRequireAuth(db);
  const requireCsrf = buildRequireCsrf(config);
  const authRateLimiter = buildAuthRateLimiter();

  router.get('/csrf', async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const rawSession = cookies[SESSION_COOKIE_NAME];
    let sessionCsrf: string | undefined;
    let sessionEmail: string | undefined;

    if (rawSession && rawSession.length >= 20) {
      const row = await db.queryOne<{
        csrf_token: string;
        expires_at: string;
        email: string;
      }>(
        `SELECT s.csrf_token, s.expires_at, u.email
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? LIMIT 1`,
        [sha256Hex(rawSession)]
      );
      if (row && new Date(row.expires_at).getTime() > Date.now()) {
        sessionCsrf = row.csrf_token;
        sessionEmail = row.email;
      }
    }

    const token = issueCsrfCookie(res, config, sessionCsrf);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      csrfToken: token,
      authenticated: Boolean(sessionEmail),
      ...(sessionEmail ? { email: sessionEmail } : {}),
    });
  });

  router.post('/login', authRateLimiter, requireCsrf, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid credentials format.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const user = await db.queryOne<{
      id: number;
      email: string;
      password_hash: string;
      role: string;
      totp_secret: string | null;
      totp_enabled: number;
      failed_login_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT id, email, password_hash, role, totp_secret, totp_enabled,
              failed_login_attempts, locked_until
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (!user) {
      verifyPassword(
        parsed.data.password,
        'scrypt$00000000000000000000000000000000$' + '0'.repeat(128)
      );
      logWarn('login_failed_unknown_account');
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (
      user.locked_until &&
      new Date(user.locked_until).getTime() > Date.now()
    ) {
      logWarn('login_blocked_account_locked', { userId: user.id });
      res.status(429).json({
        error: 'Account temporarily locked due to repeated failed attempts.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const passwordValid = verifyPassword(parsed.data.password, user.password_hash);
    if (!passwordValid) {
      const nextAttempts = user.failed_login_attempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
        : null;

      await db.execute(
        `UPDATE users
         SET failed_login_attempts = ?, locked_until = ?, updated_at = ?
         WHERE id = ?`,
        [nextAttempts, lockedUntil, nowIso, user.id]
      );

      await recordAuditEvent(db, {
        userId: user.id,
        action: shouldLock ? 'account_locked' : 'login_failed',
        resourceType: 'auth',
        resourceId: String(user.id),
      });

      logWarn('login_failed_bad_password', {
        userId: user.id,
        locked: shouldLock,
      });

      res.status(shouldLock ? 429 : 401).json({
        error: shouldLock
          ? 'Account temporarily locked due to repeated failed attempts.'
          : 'Invalid email or password.',
      });
      return;
    }

    if (user.totp_enabled === 1 && user.totp_secret) {
      if (!parsed.data.totpCode) {
        res.setHeader('Cache-Control', 'no-store');
        res.json({ authenticated: false, mfaRequired: true });
        return;
      }

      if (!verifyTotpCode(user.totp_secret, parsed.data.totpCode)) {
        const nextAttempts = user.failed_login_attempts + 1;
        const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
        const lockedUntil = shouldLock
          ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
          : null;

        await db.execute(
          `UPDATE users
           SET failed_login_attempts = ?, locked_until = ?, updated_at = ?
           WHERE id = ?`,
          [nextAttempts, lockedUntil, nowIso, user.id]
        );

        await recordAuditEvent(db, {
          userId: user.id,
          action: shouldLock ? 'account_locked_mfa' : 'mfa_login_failed',
          resourceType: 'auth',
          resourceId: String(user.id),
        });

        res.status(shouldLock ? 429 : 401).json({
          error: shouldLock
            ? 'Account temporarily locked due to repeated failed attempts.'
            : 'Invalid authenticator code.',
        });
        return;
      }
    }

    await db.execute(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, updated_at = ?
       WHERE id = ?`,
      [nowIso, user.id]
    );

    const sessionToken = randomToken(32);
    const csrfToken = randomToken(32);
    const expiresAt = new Date(
      Date.now() + SESSION_HOURS * 60 * 60 * 1000
    ).toISOString();

    await db.execute(
      `INSERT INTO sessions (user_id, token_hash, csrf_token, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [user.id, sha256Hex(sessionToken), csrfToken, expiresAt, nowIso]
    );

    await recordAuditEvent(db, {
      userId: user.id,
      action: 'login_success',
      resourceType: 'auth',
      resourceId: String(user.id),
      after: { mfaUsed: user.totp_enabled === 1 },
    });

    res.cookie(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'strict',
      path: '/',
      maxAge: SESSION_HOURS * 60 * 60 * 1000,
    });
    issueCsrfCookie(res, config, csrfToken);
    res.setHeader('Cache-Control', 'no-store');

    logInfo('login_success', { userId: user.id });

    res.json({
      authenticated: true,
      csrfToken,
      user: {
        email: user.email,
        role: user.role,
        mfaEnabled: user.totp_enabled === 1,
      },
    });
  });

  router.post('/refresh', requireAuth, requireCsrf, async (req, res) => {
    const newSessionToken = randomToken(32);
    const newCsrfToken = randomToken(32);
    const expiresAt = new Date(
      Date.now() + SESSION_HOURS * 60 * 60 * 1000
    ).toISOString();

    await db.execute(
      `UPDATE sessions SET token_hash = ?, csrf_token = ?, expires_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        sha256Hex(newSessionToken),
        newCsrfToken,
        expiresAt,
        req.user!.sessionId,
        req.user!.id,
      ]
    );

    await recordAuditEvent(db, {
      userId: req.user!.id,
      action: 'session_rotated',
      resourceType: 'auth',
      resourceId: String(req.user!.sessionId),
    });

    res.cookie(SESSION_COOKIE_NAME, newSessionToken, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'strict',
      path: '/',
      maxAge: SESSION_HOURS * 60 * 60 * 1000,
    });
    issueCsrfCookie(res, config, newCsrfToken);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ refreshed: true, csrfToken: newCsrfToken, expiresAt });
  });

  router.post('/logout', requireAuth, requireCsrf, async (req, res) => {
    if (req.user) {
      await db.execute('DELETE FROM sessions WHERE id = ?', [
        req.user.sessionId,
      ]);
      await recordAuditEvent(db, {
        userId: req.user.id,
        action: 'logout',
        resourceType: 'auth',
        resourceId: String(req.user.id),
      });
    }

    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'strict',
      path: '/',
    });
    res.json({ authenticated: false });
  });

  router.get('/me', requireAuth, async (req, res) => {
    const userRow = await db.queryOne<{ totp_enabled: number }>(
      'SELECT totp_enabled FROM users WHERE id = ? LIMIT 1',
      [req.user!.id]
    );

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      user: {
        id: req.user!.id,
        email: req.user!.email,
        role: req.user!.role,
        mfaEnabled: userRow?.totp_enabled === 1,
      },
    });
  });

  router.post(
    '/mfa/setup',
    requireAuth,
    requireAdmin,
    requirePermission('mfa:manage'),
    requireCsrf,
    async (req, res) => {
      const secret = generateTotpSecret();
      await db.execute(
        `UPDATE users SET totp_secret = ?, totp_enabled = 0, updated_at = ?
         WHERE id = ?`,
        [secret, new Date().toISOString(), req.user!.id]
      );

      const otpauthUri = buildOtpAuthUri(req.user!.email, secret);
      await recordAuditEvent(db, {
        userId: req.user!.id,
        action: 'mfa_setup_initiated',
        resourceType: 'auth',
        resourceId: String(req.user!.id),
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({ secret, otpauthUri });
    }
  );

  router.post(
    '/mfa/enable',
    requireAuth,
    requireAdmin,
    requirePermission('mfa:manage'),
    requireCsrf,
    async (req, res) => {
      const parsed = totpCodeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Valid 6-digit authenticator code required.' });
        return;
      }

      const row = await db.queryOne<{ totp_secret: string | null }>(
        'SELECT totp_secret FROM users WHERE id = ? LIMIT 1',
        [req.user!.id]
      );

      if (!row?.totp_secret || !verifyTotpCode(row.totp_secret, parsed.data.code)) {
        res.status(400).json({ error: 'Authenticator verification code is invalid.' });
        return;
      }

      await db.execute(
        `UPDATE users SET totp_enabled = 1, updated_at = ? WHERE id = ?`,
        [new Date().toISOString(), req.user!.id]
      );

      await recordAuditEvent(db, {
        userId: req.user!.id,
        action: 'mfa_enabled',
        resourceType: 'auth',
        resourceId: String(req.user!.id),
        after: { totpEnabled: true },
      });

      res.json({ mfaEnabled: true });
    }
  );

  router.post(
    '/mfa/disable',
    requireAuth,
    requireAdmin,
    requirePermission('mfa:manage'),
    requireCsrf,
    async (req, res) => {
      const parsed = mfaDisableSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Password and 6-digit MFA code required.' });
        return;
      }

      const row = await db.queryOne<{
        password_hash: string;
        totp_secret: string | null;
        totp_enabled: number;
      }>(
        'SELECT password_hash, totp_secret, totp_enabled FROM users WHERE id = ? LIMIT 1',
        [req.user!.id]
      );

      const currentPassword =
        parsed.data.currentPassword || parsed.data.password || '';
      if (!row || !verifyPassword(currentPassword, row.password_hash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (
        row.totp_enabled === 1 &&
        (!row.totp_secret || !verifyTotpCode(row.totp_secret, parsed.data.code))
      ) {
        res.status(401).json({ error: 'Authenticator code is invalid.' });
        return;
      }

      await db.execute(
        `UPDATE users SET totp_secret = NULL, totp_enabled = 0, updated_at = ?
         WHERE id = ?`,
        [new Date().toISOString(), req.user!.id]
      );

      await recordAuditEvent(db, {
        userId: req.user!.id,
        action: 'mfa_disabled',
        resourceType: 'auth',
        resourceId: String(req.user!.id),
        after: { totpEnabled: false },
      });

      res.json({ mfaEnabled: false });
    }
  );

  router.post(
    '/change-password',
    requireAuth,
    requireAdmin,
    requireCsrf,
    async (req, res) => {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            'Password does not meet complexity requirements.',
        });
        return;
      }

      const userRow = await db.queryOne<{ id: number; password_hash: string }>(
        'SELECT id, password_hash FROM users WHERE id = ? LIMIT 1',
        [req.user!.id]
      );

      if (
        !userRow ||
        !verifyPassword(parsed.data.currentPassword, userRow.password_hash)
      ) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      const nextHash = hashPassword(parsed.data.newPassword);
      await db.execute(
        `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
        [nextHash, new Date().toISOString(), req.user!.id]
      );

      await db.execute('DELETE FROM sessions WHERE user_id = ? AND id != ?', [
        req.user!.id,
        req.user!.sessionId,
      ]);

      await recordAuditEvent(db, {
        userId: req.user!.id,
        action: 'password_changed',
        resourceType: 'auth',
        resourceId: String(req.user!.id),
      });

      res.json({ updated: true });
    }
  );

  router.post(
    '/reset-request',
    authRateLimiter,
    requireCsrf,
    async (req, res) => {
      const parsed = resetRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Valid email is required.' });
        return;
      }

      const email = parsed.data.email.toLowerCase();
      const user = await db.queryOne<{ id: number }>(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [email]
      );

      if (user) {
        const nowIso = new Date().toISOString();
        await db.execute(
          `UPDATE password_reset_tokens SET used_at = ?
           WHERE user_id = ? AND used_at IS NULL`,
          [nowIso, user.id]
        );

        const rawToken = randomToken(32);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

        await db.execute(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at)
           VALUES (?, ?, ?, ?)`,
          [user.id, sha256Hex(rawToken), expiresAt, nowIso]
        );

        await recordAuditEvent(db, {
          userId: user.id,
          action: 'password_reset_requested',
          resourceType: 'auth',
          resourceId: String(user.id),
        });

        logInfo('password_reset_token_generated', { userId: user.id });
      }

      res.json({
        message:
          'If an account matches that address, a single-use reset token has been generated.',
      });
    }
  );

  router.post(
    '/reset-confirm',
    authRateLimiter,
    requireCsrf,
    async (req, res) => {
      const parsed = resetConfirmSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            'Invalid reset token or password.',
        });
        return;
      }

      const tokenHash = sha256Hex(parsed.data.token);
      const tokenRow = await db.queryOne<{
        id: number;
        user_id: number;
        expires_at: string;
        used_at: string | null;
      }>(
        `SELECT id, user_id, expires_at, used_at
         FROM password_reset_tokens
         WHERE token_hash = ? LIMIT 1`,
        [tokenHash]
      );

      if (
        !tokenRow ||
        tokenRow.used_at !== null ||
        new Date(tokenRow.expires_at).getTime() <= Date.now()
      ) {
        res.status(400).json({ error: 'Reset token is invalid or expired.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const newHash = hashPassword(parsed.data.newPassword);
      await db.execute(
        `UPDATE users
         SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = ?
         WHERE id = ?`,
        [newHash, nowIso, tokenRow.user_id]
      );

      await db.execute(
        `UPDATE password_reset_tokens SET used_at = ? WHERE id = ?`,
        [nowIso, tokenRow.id]
      );

      await db.execute('DELETE FROM sessions WHERE user_id = ?', [
        tokenRow.user_id,
      ]);

      await recordAuditEvent(db, {
        userId: tokenRow.user_id,
        action: 'password_reset_completed',
        resourceType: 'auth',
        resourceId: String(tokenRow.user_id),
      });

      res.json({ reset: true });
    }
  );

  return router;
}
