import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { DbClient } from '../db/client.js';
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
  certificateUpdateSchema,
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
import {
  deleteCertificateObject,
  isNeonObjectStorageConfigured,
  uploadCertificateObject,
} from '../utils/objectStorage.js';
import { logInfo } from '../logger.js';

export function buildAdminRouter(db: DbClient, config: AppConfig) {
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

  router.get('/overview', async (req, res) => {
    const ownerId = req.user!.id;
    const profile = await db.queryOne(
      `SELECT full_name, email, phone, location, degree, institution, graduation_year,
              current_cgpa, cgpa_scale, current_semester, availability_status, objective,
              inter_institution, inter_board, inter_stream, inter_score, inter_year,
              school_institution, school_board, school_score, school_year, updated_at
       FROM portfolio_profile WHERE owner_id = ? LIMIT 1`,
      [ownerId]
    );

    const cgpaHistory = await db.queryAll(
      `SELECT id, semester_label, sgpa, cgpa, credits, recorded_date, notes, created_at
       FROM cgpa_history WHERE owner_id = ? ORDER BY id DESC`,
      [ownerId]
    );

    const certificates = await db.queryAll(
      `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
              description, skills, file_name, file_mime, file_size, created_at
       FROM certificates WHERE owner_id = ? ORDER BY id DESC`,
      [ownerId]
    );

    const projects = await db.queryAll(
      `SELECT id, title, period, category, summary, stack, metric, repo_url, sort_order
       FROM projects WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const auditLogs = await db.queryAll(
      `SELECT id, action, resource_type, resource_id, prev_hash, entry_hash, created_at
       FROM audit_logs WHERE user_id = ? ORDER BY id DESC LIMIT 25`,
      [ownerId]
    );

    const userSecurity = await db.queryOne<{ totp_enabled: number }>(
      'SELECT totp_enabled FROM users WHERE id = ? LIMIT 1',
      [ownerId]
    );

    const customization = await getSiteCustomization(db, ownerId);
    const auditChainStatus = await verifyAuditChain(db);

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
    async (req, res) => {
      const ownerId = req.user!.id;
      const entries = await db.queryAll(
        `SELECT id, user_id, action, resource_type, resource_id,
                before_json, after_json, prev_hash, entry_hash, created_at
         FROM audit_logs WHERE user_id = ? ORDER BY id ASC`,
        [ownerId]
      );

      const chain = await verifyAuditChain(db);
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

  router.patch(
    '/profile',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid profile fields.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const before = await db.queryOne<{
        current_cgpa: number | null;
        cgpa_scale: number;
        current_semester: string;
        availability_status: string;
        objective: string;
        inter_institution: string;
        inter_board: string;
        inter_stream: string;
        inter_score: string;
        inter_year: string;
        school_institution: string;
        school_board: string;
        school_score: string;
        school_year: string;
      }>(
        `SELECT current_cgpa, cgpa_scale, current_semester, availability_status, objective,
                inter_institution, inter_board, inter_stream, inter_score, inter_year,
                school_institution, school_board, school_score, school_year
         FROM portfolio_profile WHERE owner_id = ? LIMIT 1`,
        [ownerId]
      );

      if (!before) {
        res.status(404).json({ error: 'Portfolio profile not found.' });
        return;
      }

      const nextCgpa =
        parsed.data.currentCgpa !== undefined
          ? parsed.data.currentCgpa
          : before.current_cgpa;

      const result = await db.execute(
        `UPDATE portfolio_profile
         SET current_cgpa = ?, cgpa_scale = ?, current_semester = ?,
             availability_status = ?, objective = ?,
             inter_institution = ?, inter_board = ?, inter_stream = ?, inter_score = ?, inter_year = ?,
             school_institution = ?, school_board = ?, school_score = ?, school_year = ?,
             updated_at = ?
         WHERE owner_id = ?`,
        [
          nextCgpa,
          parsed.data.cgpaScale,
          parsed.data.currentSemester,
          parsed.data.availabilityStatus,
          parsed.data.objective,
          parsed.data.interInstitution ?? before.inter_institution,
          parsed.data.interBoard ?? before.inter_board,
          parsed.data.interStream ?? before.inter_stream,
          parsed.data.interScore ?? before.inter_score,
          parsed.data.interYear ?? before.inter_year,
          parsed.data.schoolInstitution ?? before.school_institution,
          parsed.data.schoolBoard ?? before.school_board,
          parsed.data.schoolScore ?? before.school_score,
          parsed.data.schoolYear ?? before.school_year,
          new Date().toISOString(),
          ownerId,
        ]
      );

      if (result.changes === 0) {
        res.status(404).json({ error: 'Portfolio profile not found.' });
        return;
      }

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'profile_updated',
        resourceType: 'portfolio_profile',
        resourceId: String(ownerId),
        before,
        after: parsed.data,
      });

      res.json({ updated: true });
    }
  );

  router.post('/cgpa', requirePermission('cgpa:write'), async (req, res) => {
    const parsed = cgpaEntrySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid CGPA entry.',
      });
      return;
    }

    const ownerId = req.user!.id;
    const nowIso = new Date().toISOString();
    const createdId = await db.insertReturningId(
      `INSERT INTO cgpa_history (owner_id, semester_label, sgpa, cgpa, credits, recorded_date, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ownerId,
        parsed.data.semesterLabel,
        parsed.data.sgpa,
        parsed.data.cgpa,
        parsed.data.credits ?? null,
        parsed.data.recordedDate,
        parsed.data.notes,
        nowIso,
      ]
    );

    await db.execute(
      `UPDATE portfolio_profile
       SET current_cgpa = ?, current_semester = ?, updated_at = ?
       WHERE owner_id = ?`,
      [parsed.data.cgpa, parsed.data.semesterLabel, nowIso, ownerId]
    );

    await recordAuditEvent(db, {
      userId: ownerId,
      action: 'cgpa_added',
      resourceType: 'cgpa_history',
      resourceId: String(createdId),
      after: parsed.data,
    });

    res.status(201).json({ id: createdId });
  });

  router.delete(
    '/cgpa/:id',
    requirePermission('cgpa:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid record identifier.' });
        return;
      }

      const ownerId = req.user!.id;
      const before = await db.queryOne(
        'SELECT id, semester_label, sgpa, cgpa FROM cgpa_history WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );

      const delResult = await db.execute(
        'DELETE FROM cgpa_history WHERE id = ? AND owner_id = ?',
        [parsedId.data.id, ownerId]
      );

      if (delResult.changes === 0) {
        res.status(404).json({ error: 'Record not found.' });
        return;
      }

      const latest = await db.queryOne<{ cgpa: number; semester_label: string }>(
        `SELECT cgpa, semester_label FROM cgpa_history
         WHERE owner_id = ? ORDER BY id DESC LIMIT 1`,
        [ownerId]
      );

      await db.execute(
        `UPDATE portfolio_profile
         SET current_cgpa = ?, current_semester = COALESCE(?, current_semester), updated_at = ?
         WHERE owner_id = ?`,
        [
          latest ? latest.cgpa : null,
          latest ? latest.semester_label : null,
          new Date().toISOString(),
          ownerId,
        ]
      );

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'cgpa_deleted',
        resourceType: 'cgpa_history',
        resourceId: String(parsedId.data.id),
        before,
      });

      res.json({ deleted: true });
    }
  );

  async function storeUploadedCertificateFile(
    file: Express.Multer.File,
    nowIso: string
  ): Promise<{ safeFileName: string; fileMime: string; fileSize: number }> {
    const validated = validateUploadedFile(file, config.maxUploadBytes);
    const safeFileName = validated.safeFilename;
    const fileMime = validated.mimeType;
    const fileSize = validated.sizeBytes;

    // Primary cloud storage: Neon Object Storage (S3) when configured
    if (isNeonObjectStorageConfigured()) {
      await uploadCertificateObject(safeFileName, file.buffer, fileMime);
    } else {
      // Fallback persistent database storage (works on Vercel Postgres & local SQLite)
      await db.execute(
        `INSERT INTO certificate_files (file_name, file_mime, file_size, data, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [safeFileName, fileMime, fileSize, file.buffer, nowIso]
      );
    }

    // Mirror to local disk when running in stateful non-serverless environments
    if (!config.isServerless && fs.existsSync(config.uploadDir)) {
      const targetPath = path.join(config.uploadDir, safeFileName);
      fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });
    }

    return { safeFileName, fileMime, fileSize };
  }

  async function removeStoredCertificateFile(fileName: string): Promise<void> {
    if (isNeonObjectStorageConfigured()) {
      try {
        await deleteCertificateObject(fileName);
      } catch {
        // Ignore missing remote object on delete cleanup
      }
    }
    await db.execute('DELETE FROM certificate_files WHERE file_name = ?', [
      fileName,
    ]);
    if (!config.isServerless) {
      const safePath = resolveSafeUploadPath(config.uploadDir, fileName);
      if (safePath && fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
    }
  }

  router.post(
    '/certificates',
    requirePermission('certificates:write'),
    upload.single('file'),
    async (req, res) => {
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
      const nowIso = new Date().toISOString();

      if (req.file) {
        try {
          const stored = await storeUploadedCertificateFile(req.file, nowIso);
          safeFileName = stored.safeFileName;
          fileMime = stored.fileMime;
          fileSize = stored.fileSize;
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error ? err.message : 'File validation failed.',
          });
          return;
        }
      }

      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO certificates (
          owner_id, title, kind, issuer, issued_date,
          credential_id, credential_url, description, skills,
          file_name, file_mime, file_size, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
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
          fileSize,
          nowIso,
        ]
      );

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_added',
        resourceType: 'certificates',
        resourceId: String(createdId),
        after: {
          title: parsed.data.title,
          issuer: parsed.data.issuer,
          fileName: safeFileName,
        },
      });

      logInfo('certificate_created', {
        certId: createdId,
        hasFile: Boolean(safeFileName),
      });

      res.status(201).json({ id: createdId, fileName: safeFileName });
    }
  );

  router.patch(
    '/certificates/:id',
    requirePermission('certificates:write'),
    upload.single('file'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid certificate identifier.' });
        return;
      }

      const parsed = certificateUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message || 'Invalid certificate metadata.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const existing = await db.queryOne<{
        id: number;
        title: string;
        kind: string;
        issuer: string;
        issued_date: string;
        credential_id: string;
        credential_url: string;
        description: string;
        skills: string;
        file_name: string | null;
        file_mime: string | null;
        file_size: number | null;
      }>(
        `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
                description, skills, file_name, file_mime, file_size
         FROM certificates WHERE id = ? AND owner_id = ? LIMIT 1`,
        [parsedId.data.id, ownerId]
      );

      if (!existing) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }

      let nextFileName: string | null = existing.file_name;
      let nextFileMime: string | null = existing.file_mime;
      let nextFileSize: number | null = existing.file_size;
      let oldFileToDelete: string | null = null;
      const nowIso = new Date().toISOString();

      if (req.file) {
        try {
          const stored = await storeUploadedCertificateFile(req.file, nowIso);
          nextFileName = stored.safeFileName;
          nextFileMime = stored.fileMime;
          nextFileSize = stored.fileSize;
          if (existing.file_name && existing.file_name !== nextFileName) {
            oldFileToDelete = existing.file_name;
          }
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error ? err.message : 'File validation failed.',
          });
          return;
        }
      } else if (parsed.data.removeFile === 'true') {
        nextFileName = null;
        nextFileMime = null;
        nextFileSize = null;
        if (existing.file_name) {
          oldFileToDelete = existing.file_name;
        }
      }

      await db.execute(
        `UPDATE certificates
         SET title = ?, kind = ?, issuer = ?, issued_date = ?,
             credential_id = ?, credential_url = ?, description = ?, skills = ?,
             file_name = ?, file_mime = ?, file_size = ?
         WHERE id = ? AND owner_id = ?`,
        [
          parsed.data.title,
          parsed.data.kind,
          parsed.data.issuer,
          parsed.data.issuedDate,
          parsed.data.credentialId,
          parsed.data.credentialUrl,
          parsed.data.description,
          parsed.data.skills,
          nextFileName,
          nextFileMime,
          nextFileSize,
          parsedId.data.id,
          ownerId,
        ]
      );

      if (oldFileToDelete) {
        await removeStoredCertificateFile(oldFileToDelete);
      }

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_updated',
        resourceType: 'certificates',
        resourceId: String(parsedId.data.id),
        before: {
          title: existing.title,
          issuer: existing.issuer,
          fileName: existing.file_name,
        },
        after: {
          title: parsed.data.title,
          issuer: parsed.data.issuer,
          fileName: nextFileName,
        },
      });

      logInfo('certificate_updated', {
        certId: parsedId.data.id,
        hasFile: Boolean(nextFileName),
      });

      res.json({ id: parsedId.data.id, fileName: nextFileName });
    }
  );

  router.delete(
    '/certificates/:id',
    requirePermission('certificates:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid certificate identifier.' });
        return;
      }

      const ownerId = req.user!.id;
      const existing = await db.queryOne<{
        id: number;
        title: string;
        file_name: string | null;
      }>(
        'SELECT id, title, file_name FROM certificates WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );

      if (!existing) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }

      await db.execute(
        'DELETE FROM certificates WHERE id = ? AND owner_id = ?',
        [parsedId.data.id, ownerId]
      );

      if (existing.file_name) {
        await removeStoredCertificateFile(existing.file_name);
      }

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_deleted',
        resourceType: 'certificates',
        resourceId: String(parsedId.data.id),
        before: { title: existing.title },
      });

      res.json({ deleted: true });
    }
  );

  router.post(
    '/projects',
    requirePermission('projects:write'),
    async (req, res) => {
      const parsed = projectCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid project data.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO projects (owner_id, title, period, category, summary, stack, metric, repo_url, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ownerId,
          parsed.data.title,
          parsed.data.period,
          parsed.data.category,
          parsed.data.summary,
          parsed.data.stack,
          parsed.data.metric,
          parsed.data.repoUrl,
          new Date().toISOString(),
        ]
      );

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'project_added',
        resourceType: 'projects',
        resourceId: String(createdId),
        after: { title: parsed.data.title },
      });

      res.status(201).json({ id: createdId });
    }
  );

  router.delete(
    '/projects/:id',
    requirePermission('projects:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      const ownerId = req.user!.id;
      const before = await db.queryOne(
        'SELECT id, title FROM projects WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );

      const delResult = await db.execute(
        'DELETE FROM projects WHERE id = ? AND owner_id = ?',
        [parsedId.data.id, ownerId]
      );

      if (delResult.changes === 0) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      await recordAuditEvent(db, {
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
    async (req, res) => {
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
      const before = await getSiteCustomization(db, ownerId);
      await saveSiteCustomization(db, ownerId, parsed.data);

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'customization_updated',
        resourceType: 'site_customization',
        resourceId: String(ownerId),
        before: {
          primaryBg: before.primaryBg,
          secondaryBg: before.secondaryBg,
        },
        after: {
          primaryBg: parsed.data.primaryBg,
          secondaryBg: parsed.data.secondaryBg,
        },
      });

      res.json({ updated: true, customization: parsed.data });
    }
  );

  router.post(
    '/customization/reset',
    requirePermission('customization:write'),
    async (req, res) => {
      const ownerId = req.user!.id;
      const before = await getSiteCustomization(db, ownerId);
      await saveSiteCustomization(db, ownerId, DEFAULT_CUSTOMIZATION);

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'customization_reset',
        resourceType: 'site_customization',
        resourceId: String(ownerId),
        before: {
          primaryBg: before.primaryBg,
          secondaryBg: before.secondaryBg,
        },
        after: {
          primaryBg: DEFAULT_CUSTOMIZATION.primaryBg,
          secondaryBg: DEFAULT_CUSTOMIZATION.secondaryBg,
        },
      });

      res.json({ reset: true, customization: DEFAULT_CUSTOMIZATION });
    }
  );

  return router;
}
