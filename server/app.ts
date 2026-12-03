import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { AppConfig } from './config.js';
import { buildSecurityMiddleware } from './middleware/securityHeaders.js';
import { buildCorsMiddleware } from './middleware/cors.js';
import { errorHandler } from './middleware/errorHandler.js';
import { buildAuthRouter } from './routes/auth.js';
import { buildAdminRouter } from './routes/admin.js';
import { buildMediaRouter } from './routes/media.js';
import { buildRequireAuth } from './middleware/auth.js';
import { buildPublicRateLimiter } from './middleware/rateLimit.js';
import { getSiteCustomization } from './utils/customization.js';
import { logInfo } from './logger.js';

export function createApp(db: DatabaseSync, config: AppConfig) {
  const app = express();
  const publicRateLimiter = buildPublicRateLimiter();

  app.disable('x-powered-by');
  if (config.trustProxy) {
    app.set('trust proxy', config.trustProxy);
  }

  app.use(buildSecurityMiddleware(config));
  app.use(buildCorsMiddleware(config));
  app.use(express.json({ limit: '64kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  // Structured request duration telemetry for monitoring/SIEM ingestion (no PII)
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/') || res.statusCode >= 500) {
        logInfo('http_telemetry', {
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - start,
        });
      }
    });
    next();
  });

  // Health & Readiness probes for container orchestrators
  app.get('/healthz', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ status: 'ok' });
  });

  app.get('/readyz', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      db.prepare('SELECT 1 AS ok').get();
      fs.accessSync(config.uploadDir, fs.constants.R_OK | fs.constants.W_OK);
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'degraded' });
    }
  });

  // Public portfolio data document (non-API path so all /api/* routes stay authenticated)
  app.get('/data/portfolio.json', publicRateLimiter, (_req, res) => {
    const profile = db
      .prepare(
        `SELECT full_name, email, phone, location, degree, institution, graduation_year,
                current_cgpa, cgpa_scale, current_semester, availability_status, objective, updated_at
         FROM portfolio_profile ORDER BY id ASC LIMIT 1`
      )
      .get();

    const cgpaHistory = db
      .prepare(
        `SELECT id, semester_label, sgpa, cgpa, credits, recorded_date, notes
         FROM cgpa_history ORDER BY id DESC`
      )
      .all();

    const certificates = db
      .prepare(
        `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
                description, skills, file_name, file_mime, file_size
         FROM certificates ORDER BY id DESC`
      )
      .all();

    const projects = db
      .prepare(
        `SELECT id, title, period, category, summary, stack, metric, repo_url
         FROM projects ORDER BY sort_order ASC, id DESC`
      )
      .all();

    const customization = getSiteCustomization(db);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      profile,
      cgpaHistory,
      certificates,
      projects,
      customization,
    });
  });

  // Authenticated & CSRF-protected API routes
  app.use('/api/auth', buildAuthRouter(db, config));
  app.use('/api/admin', buildAdminRouter(db, config));

  // Unmatched /api/* routes fail closed (401 when unauthenticated, 404 if authenticated)
  app.use('/api', buildRequireAuth(db), (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Safe uploaded certificate media delivery (rate limited)
  app.use('/media', publicRateLimiter, buildMediaRouter(db, config));

  // Serve built client assets in production (or when dist exists)
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );

    app.get(['/', '/admin'], (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
