import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { DatabaseSync } from 'node:sqlite';
import { AppConfig } from '../config.js';
import {
  buildRequireAuth,
  requireAdmin,
  requirePermission,
} from '../middleware/auth.js';
import { buildRequireCsrf } from '../middleware/csrf.js';
import { buildApiRateLimiter } from '../middleware/rateLimit.js';
import {
  resolveSafeUploadPath,
  validateUploadedFile,
} from '../utils/fileValidation.js';
import {
  certificateCreateSchema,
  cgpaEntrySchema,
  idParamSchema,
  profileUpdateSchema,
  projectCreateSchema,
} from '../utils/validation.js';
import {
  DEFAULT_CUSTOMIZATION,
  getSiteCustomization,
  saveSiteCustomization,
  siteCustomizationSchema,
} from '../utils/customization.js';
import { recordAuditEvent, verifyAuditChain } from '../utils/audit.js';
import { logInfo } from '../logger.js';

export function buildAdminRouter(db: DatabaseSync, config: AppConfig) {
  const router = express.Router();
  const requireAuth = buildRequireAuth(db);
  const requireCsrf = buildRequireCsrf(config);
  const apiRateLimiter = buildApiRateLimiter();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: config.maxUploadBytes,
      files: 1,
    },
  });

  router.use(apiRateLimiter, requireAuth, requireAdmin, requireCsrf);

  router.get('/overview', (req, res) => {
    const ownerId = req.user!.id;
    const profile = db
      .prepare(
        `SELECT full_name, email, phone, location, degree, institution, graduation_year,
                current_cgpa, cgpa_scale, current_semester, availability_status, objective, updated_at
         FROM portfolio_profile WHERE owner_id = ? LIMIT 1`
      )
      .get(ownerId);

    const cgpaHistory = db
      .prepare(
        `SELECT id, semester_label, sgpa, cgpa, credits, recorded_date, notes, created_at
         FROM cgpa_history WHERE owner_id = ? ORDER BY id DESC`
      )
      .all(ownerId);

    const certificates = db
      .prepare(
        `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
                description, skills, file_name, file_mime, file_size, created_at
         FROM certificates WHERE owner_id = ? ORDER BY id DESC`
      )
      .all(ownerId);

    const projects = db
      .prepare(
        `SELECT id, title, period, category, summary, stack, metric, repo_url, sort_order
         FROM projects WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`
      )
      .all(ownerId);

    const auditLogs = db
      .prepare(
        `SELECT id, action, resource_type, resource_id, prev_hash, entry_hash, created_at
         FROM audit_logs WHERE user_id = ? ORDER BY id DESC LIMIT 25`
      )
      .all(ownerId);

    const userSecurity = db
      .prepare('SELECT totp_enabled FROM users WHERE id = ? LIMIT 1')
      .get(ownerId) as { totp_enabled: number } | undefined;

    const customization = getSiteCustomization(db, ownerId);
    const auditChainStatus = verifyAuditChain(db);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      profile,
      cgpaHistory,
      certificates,
      projects,
      auditLogs,
      customization,
      auditChainStatus,
      mfaEnabled: userSecurity?.totp_enabled === 1,
    });
  });

  router.get(
    '/audit-logs/export',
    requirePermission('audit:read'),
    (req, res) => {
      const ownerId = req.user!.id;
      const entries = db
        .prepare(
          `SELECT id, user_id, action, resource_type, resource_id,
                  before_json, after_json, prev_hash, entry_hash, created_at
           FROM audit_logs WHERE user_id = ? ORDER BY id ASC`
        )
        .all(ownerId);

      const chain = verifyAuditChain(db);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="audit-log-export.json"'
      );
      res.json({
        exportedAt: new Date().toISOString(),
        chainValid: chain.valid,
        checkedEntries: chain.checkedEntries,
        entries,
      });
    }
  );

  router.patch('/profile', requirePermission('profile:write'), (req, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid profile fields.',
      });
      return;
    }

    const ownerId = req.user!.id;
    const before = db
      .prepare(
        `SELECT current_cgpa, cgpa_scale, current_semester, availability_status, objective
         FROM portfolio_profile WHERE owner_id = ? LIMIT 1`
      )
      .get(ownerId);

    const result = db
      .prepare(
        `UPDATE portfolio_profile
         SET current_cgpa = ?, cgpa_scale = ?, current_semester = ?,
             availability_status = ?, objective = ?, updated_at = datetime('now')
         WHERE owner_id = ?`
      )
      .run(
        parsed.data.currentCgpa,
        parsed.data.cgpaScale,
        parsed.data.currentSemester,
        parsed.data.availabilityStatus,
        parsed.data.objective,
        ownerId
      );

    if (result.changes === 0) {
      res.status(404).json({ error: 'Portfolio profile not found.' });
      return;
    }

    recordAuditEvent(db, {
      userId: ownerId,
      action: 'profile_updated',
      resourceType: 'portfolio_profile',
      resourceId: String(ownerId),
      before,
      after: parsed.data,
    });

    res.json({ updated: true });
  });

  router.post('/cgpa', requirePermission('cgpa:write'), (req, res) => {
    const parsed = cgpaEntrySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid CGPA entry.',
      });
      return;
    }

    const ownerId = req.user!.id;
    const insertResult = db
      .prepare(
        `INSERT INTO cgpa_history (owner_id, semester_label, sgpa, cgpa, credits, recorded_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ownerId,
        parsed.data.semesterLabel,
        parsed.data.sgpa,
        parsed.data.cgpa,
        parsed.data.credits ?? null,
        parsed.data.recordedDate,
        parsed.data.notes
      );

    db.prepare(
      `UPDATE portfolio_profile
       SET current_cgpa = ?, current_semester = ?, updated_at = datetime('now')
       WHERE owner_id = ?`
    ).run(parsed.data.cgpa, parsed.data.semesterLabel, ownerId);

    const createdId = Number(insertResult.lastInsertRowid);
    recordAuditEvent(db, {
      userId: ownerId,
      action: 'cgpa_added',
      resourceType: 'cgpa_history',
      resourceId: String(createdId),
      after: parsed.data,
    });

    res.status(201).json({ id: createdId });
  });

  router.delete('/cgpa/:id', requirePermission('cgpa:write'), (req, res) => {
    const parsedId = idParamSchema.safeParse(req.params);
    if (!parsedId.success) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }

    const ownerId = req.user!.id;
    const before = db
      .prepare(
        'SELECT id, semester_label, sgpa, cgpa FROM cgpa_history WHERE id = ? AND owner_id = ? LIMIT 1'
      )
      .get(parsedId.data.id, ownerId);

    const delResult = db
      .prepare('DELETE FROM cgpa_history WHERE id = ? AND owner_id = ?')
      .run(parsedId.data.id, ownerId);

    if (delResult.changes === 0) {
      res.status(404).json({ error: 'Record not found.' });
      return;
    }

    const latest = db
      .prepare(
        `SELECT cgpa, semester_label FROM cgpa_history
         WHERE owner_id = ? ORDER BY id DESC LIMIT 1`
      )
      .get(ownerId) as { cgpa: number; semester_label: string } | undefined;

    db.prepare(
      `UPDATE portfolio_profile
       SET current_cgpa = ?, current_semester = COALESCE(?, current_semester), updated_at = datetime('now')
       WHERE owner_id = ?`
    ).run(
      latest ? latest.cgpa : null,
      latest ? latest.semester_label : null,
      ownerId
    );

    recordAuditEvent(db, {
      userId: ownerId,
      action: 'cgpa_deleted',
      resourceType: 'cgpa_history',
      resourceId: String(parsedId.data.id),
      before,
    });

    res.json({ deleted: true });
  });

  router.post(
    '/certificates',
    requirePermission('certificates:write'),
    upload.single('file'),
    (req, res) => {
      const parsed = certificateCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message || 'Invalid certificate metadata.',
        });
        return;
      }

      let safeFileName: string | null = null;
      let fileMime: string | null = null;
      let fileSize: number | null = null;

      if (req.file) {
        try {
          const validated = validateUploadedFile(req.file, config.maxUploadBytes);
          const targetPath = path.join(config.uploadDir, validated.safeFilename);
          fs.writeFileSync(targetPath, req.file.buffer, { mode: 0o600 });
          safeFileName = validated.safeFilename;
          fileMime = validated.mimeType;
          fileSize = validated.sizeBytes;
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error ? err.message : 'File validation failed.',
          });
          return;
        }
      }

      const ownerId = req.user!.id;
      const insertResult = db
        .prepare(
          `INSERT INTO certificates (
            owner_id, title, kind, issuer, issued_date,
            credential_id, credential_url, description, skills,
            file_name, file_mime, file_size
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          ownerId,
          parsed.data.title,
          parsed.data.kind,
          parsed.data.issuer,
          parsed.data.issuedDate,
          parsed.data.credentialId,
          parsed.data.credentialUrl,
          parsed.data.description,
          parsed.data.skills,
          safeFileName,
          fileMime,
          fileSize
        );

      const createdId = Number(insertResult.lastInsertRowid);
      recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_added',
        resourceType: 'certificates',
        resourceId: String(createdId),
        after: { title: parsed.data.title, issuer: parsed.data.issuer, fileName: safeFileName },
      });

      logInfo('certificate_created', {
        certId: createdId,
        hasFile: Boolean(safeFileName),
      });

      res.status(201).json({ id: createdId, fileName: safeFileName });
    }
  );

  router.delete(
    '/certificates/:id',
    requirePermission('certificates:write'),
    (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid certificate identifier.' });
        return;
      }

      const ownerId = req.user!.id;
      const existing = db
        .prepare(
          'SELECT id, title, file_name FROM certificates WHERE id = ? AND owner_id = ? LIMIT 1'
        )
        .get(parsedId.data.id, ownerId) as
        | { id: number; title: string; file_name: string | null }
        | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }

      db.prepare('DELETE FROM certificates WHERE id = ? AND owner_id = ?').run(
        parsedId.data.id,
        ownerId
      );

      if (existing.file_name) {
        const safePath = resolveSafeUploadPath(
          config.uploadDir,
          existing.file_name
        );
        if (safePath && fs.existsSync(safePath)) {
          fs.unlinkSync(safePath);
        }
      }

      recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_deleted',
        resourceType: 'certificates',
        resourceId: String(parsedId.data.id),
        before: { title: existing.title },
      });

      res.json({ deleted: true });
    }
  );

  router.post('/projects', requirePermission('projects:write'), (req, res) => {
    const parsed = projectCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid project data.',
      });
      return;
    }

    const ownerId = req.user!.id;
    const insertResult = db
      .prepare(
        `INSERT INTO projects (owner_id, title, period, category, summary, stack, metric, repo_url, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        ownerId,
        parsed.data.title,
        parsed.data.period,
        parsed.data.category,
        parsed.data.summary,
        parsed.data.stack,
        parsed.data.metric,
        parsed.data.repoUrl
      );

    const createdId = Number(insertResult.lastInsertRowid);
    recordAuditEvent(db, {
      userId: ownerId,
      action: 'project_added',
      resourceType: 'projects',
      resourceId: String(createdId),
      after: { title: parsed.data.title },
    });

    res.status(201).json({ id: createdId });
  });

  router.delete(
    '/projects/:id',
    requirePermission('projects:write'),
    (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      const ownerId = req.user!.id;
      const before = db
        .prepare(
          'SELECT id, title FROM projects WHERE id = ? AND owner_id = ? LIMIT 1'
        )
        .get(parsedId.data.id, ownerId);

      const delResult = db
        .prepare('DELETE FROM projects WHERE id = ? AND owner_id = ?')
        .run(parsedId.data.id, ownerId);

      if (delResult.changes === 0) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      recordAuditEvent(db, {
        userId: ownerId,
        action: 'project_deleted',
        resourceType: 'projects',
        resourceId: String(parsedId.data.id),
        before,
      });

      res.json({ deleted: true });
    }
  );

  router.put(
    '/customization',
    requirePermission('customization:write'),
    (req, res) => {
      const parsed = siteCustomizationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            'Invalid frontend customization settings.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const before = getSiteCustomization(db, ownerId);
      saveSiteCustomization(db, ownerId, parsed.data);

      recordAuditEvent(db, {
        userId: ownerId,
        action: 'customization_updated',
        resourceType: 'site_customization',
        resourceId: String(ownerId),
        before: { primaryBg: before.primaryBg, secondaryBg: before.secondaryBg },
        after: { primaryBg: parsed.data.primaryBg, secondaryBg: parsed.data.secondaryBg },
      });

      res.json({ updated: true, customization: parsed.data });
    }
  );

  router.post(
    '/customization/reset',
    requirePermission('customization:write'),
    (req, res) => {
      const ownerId = req.user!.id;
      const before = getSiteCustomization(db, ownerId);
      saveSiteCustomization(db, ownerId, DEFAULT_CUSTOMIZATION);

      recordAuditEvent(db, {
        userId: ownerId,
        action: 'customization_reset',
        resourceType: 'site_customization',
        resourceId: String(ownerId),
        before: { primaryBg: before.primaryBg, secondaryBg: before.secondaryBg },
        after: { primaryBg: DEFAULT_CUSTOMIZATION.primaryBg, secondaryBg: DEFAULT_CUSTOMIZATION.secondaryBg },
      });

      res.json({ reset: true, customization: DEFAULT_CUSTOMIZATION });
    }
  );

  return router;
}
