import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DbClient } from './db/client.js';
import { AppConfig } from './config.js';
import { buildSecurityMiddleware } from './middleware/securityHeaders.js';
import { buildCorsMiddleware } from './middleware/cors.js';
import { errorHandler } from './middleware/errorHandler.js';
import { buildAuthRouter } from './routes/auth.js';
import { buildAdminRouter } from './routes/admin.js';
import { buildMediaRouter } from './routes/media.js';
import { buildRequireAuth } from './middleware/auth.js';
import { buildPublicRateLimiter } from './middleware/rateLimit.js';
import {
  getActivePortfolioVersion,
  getSiteCustomization,
} from './utils/customization.js';
import { getSiteCustomizationV2 } from './utils/customizationV2.js';
import { logInfo } from './logger.js';

export function createApp(db: DbClient, config: AppConfig) {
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

  app.get('/healthz', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ status: 'ok' });
  });

  app.get('/readyz', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await db.queryOne('SELECT 1 AS ok');
      if (!config.isServerless) {
        fs.accessSync(config.uploadDir, fs.constants.R_OK | fs.constants.W_OK);
      }
      res.json({ status: 'ready', dialect: db.dialect });
    } catch {
      res.status(503).json({ status: 'degraded' });
    }
  });

  app.get('/data/portfolio.json', publicRateLimiter, async (_req, res) => {
    const profile = await db.queryOne(
      `SELECT full_name, email, phone, location, degree, institution, graduation_year,
              current_cgpa, cgpa_scale, current_semester, availability_status, objective,
              inter_institution, inter_board, inter_stream, inter_score, inter_year,
              school_institution, school_board, school_score, school_year, updated_at
       FROM portfolio_profile ORDER BY id ASC LIMIT 1`
    );

    const cgpaHistory = await db.queryAll(
      `SELECT id, semester_label, sgpa, cgpa, credits, recorded_date, notes
       FROM cgpa_history ORDER BY sort_order ASC, id DESC`
    );

    const certificates = await db.queryAll(
      `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
              description, skills, file_name, file_mime, file_size,
              logo_name, logo_mime, logo_size
       FROM certificates ORDER BY sort_order ASC, id DESC`
    );

    const projects = await db.queryAll(
      `SELECT id, title, period, category, summary, stack, metric, repo_url,
              image_name, image_mime, image_size
       FROM projects ORDER BY sort_order ASC, id DESC`
    );

    const activeVersion = await getActivePortfolioVersion(db);
    const customization = await getSiteCustomization(db);
    const customizationV2 = await getSiteCustomizationV2(db);

    const publicResume = await db.queryOne(
      `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
       FROM resume_snapshots
       WHERE is_public = 1
       ORDER BY id DESC
       LIMIT 1`
    );

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      activeVersion,
      profile,
      cgpaHistory,
      certificates,
      projects,
      customization,
      customizationV2,
      publicResume: publicResume || null,
    });
  });

  app.get('/resume.tex', publicRateLimiter, async (_req, res) => {
    const publicResume = await db.queryOne<{
      version_label: string;
      latex_source: string;
    }>(
      `SELECT version_label, latex_source
       FROM resume_snapshots
       WHERE is_public = 1
       ORDER BY id DESC
       LIMIT 1`
    );
    if (!publicResume) {
      res.status(404).type('text/plain').send('No public resume snapshot is currently published.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="karthikeya-ganugula-resume-${publicResume.version_label}.tex"`
    );
    res.type('text/plain; charset=utf-8').send(publicResume.latex_source);
  });

  app.use('/api/auth', buildAuthRouter(db, config));
  app.use('/api/admin', buildAdminRouter(db, config));

  app.use('/api', buildRequireAuth(db), (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use('/media', publicRateLimiter, buildMediaRouter(db, config));

  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );

    app.get(
      ['/', '/projects', '/academics', '/credentials', '/skills', '/resume', '/admin', '/admin/*splat'],
      (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      }
    );
  }

  app.use(errorHandler);
  return app;
}
