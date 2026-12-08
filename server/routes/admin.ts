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
  projectUpdateSchema,
  reorderIdsSchema,
  siteAssetKindSchema,
} from '../utils/validation.js';
import {
  DEFAULT_CUSTOMIZATION,
  getSiteCustomization,
  saveSiteCustomization,
  SiteCustomization,
  siteCustomizationSchema,
} from '../utils/customization.js';
import {
  buildResumeLatex,
  ResumeCertificateRow,
  ResumeCgpaRow,
  ResumeProfileRow,
  ResumeProjectRow,
} from '../utils/resumeLatex.js';
import { recordAuditEvent, verifyAuditChain } from '../utils/audit.js';
import {
  deleteStoredObject,
  isNeonObjectStorageConfigured,
  StorageFolder,
  uploadStoredObject,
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
      files: 2,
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
      `SELECT id, semester_label, sgpa, cgpa, credits, recorded_date, notes, sort_order, created_at
       FROM cgpa_history WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const certificates = await db.queryAll(
      `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
              description, skills, file_name, file_mime, file_size,
              logo_name, logo_mime, logo_size, sort_order, created_at
       FROM certificates WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const projects = await db.queryAll(
      `SELECT id, title, period, category, summary, stack, metric, repo_url,
              image_name, image_mime, image_size, sort_order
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

  const REORDER_SQL_BY_RESOURCE = {
    certificates:
      'UPDATE certificates SET sort_order = ? WHERE id = ? AND owner_id = ?',
    projects:
      'UPDATE projects SET sort_order = ? WHERE id = ? AND owner_id = ?',
    cgpa_history:
      'UPDATE cgpa_history SET sort_order = ? WHERE id = ? AND owner_id = ?',
  } as const;

  async function applyReorder(
    resource: keyof typeof REORDER_SQL_BY_RESOURCE,
    ownerId: number,
    orderedIds: number[]
  ): Promise<void> {
    const sql = REORDER_SQL_BY_RESOURCE[resource];
    const uniqueIds = Array.from(new Set(orderedIds));
    for (let idx = 0; idx < uniqueIds.length; idx++) {
      await db.execute(sql, [idx + 1, uniqueIds[idx], ownerId]);
    }
    await recordAuditEvent(db, {
      userId: ownerId,
      action: `${resource}_reordered`,
      resourceType: resource,
      resourceId: String(ownerId),
      after: { orderedIds: uniqueIds },
    });
  }

  router.patch(
    '/cgpa/reorder',
    requirePermission('cgpa:write'),
    async (req, res) => {
      const parsed = reorderIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid reorder list.' });
        return;
      }
      await applyReorder('cgpa_history', req.user!.id, parsed.data.orderedIds);
      res.json({ reordered: true });
    }
  );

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

  async function storeUploadedAsset(
    folder: StorageFolder,
    file: Express.Multer.File,
    nowIso: string,
    allowedFormats: ReadonlyArray<'pdf' | 'png' | 'jpg' | 'webp'> = [
      'pdf',
      'png',
      'jpg',
      'webp',
    ]
  ): Promise<{ safeFileName: string; fileMime: string; fileSize: number }> {
    const validated = validateUploadedFile(
      file,
      config.maxUploadBytes,
      allowedFormats
    );
    const safeFileName = validated.safeFilename;
    const fileMime = validated.mimeType;
    const fileSize = validated.sizeBytes;

    // Primary cloud storage: Neon Object Storage (S3) when configured
    const usedS3 = isNeonObjectStorageConfigured();
    if (usedS3) {
      await uploadStoredObject(folder, safeFileName, file.buffer, fileMime);
    }

    // Persistent DB fallback (or 0-byte authorization record for 'site' when backed by S3)
    if (!usedS3 || folder === 'site') {
      const storedBytes = usedS3 ? Buffer.alloc(0) : file.buffer;
      await db.execute(
        `INSERT INTO uploaded_assets (file_name, category, file_mime, file_size, data, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [safeFileName, folder, fileMime, fileSize, storedBytes, nowIso]
      );
    }

    // Mirror to local disk when running in stateful non-serverless environments
    if (!config.isServerless && fs.existsSync(config.uploadDir)) {
      const targetPath = path.join(config.uploadDir, safeFileName);
      fs.writeFileSync(targetPath, file.buffer, { mode: 0o600 });
    }

    return { safeFileName, fileMime, fileSize };
  }

  async function removeStoredAsset(
    folder: StorageFolder,
    fileName: string
  ): Promise<void> {
    if (isNeonObjectStorageConfigured()) {
      try {
        await deleteStoredObject(folder, fileName);
      } catch {
        // Ignore missing remote object on delete cleanup
      }
    }
    await db.execute('DELETE FROM uploaded_assets WHERE file_name = ?', [
      fileName,
    ]);
    if (folder === 'certificates') {
      await db.execute('DELETE FROM certificate_files WHERE file_name = ?', [
        fileName,
      ]);
    }
    if (!config.isServerless) {
      const safePath = resolveSafeUploadPath(config.uploadDir, fileName);
      if (safePath && fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
    }
  }

  const IMAGE_FORMATS: ReadonlyArray<'png' | 'jpg' | 'webp'> = [
    'png',
    'jpg',
    'webp',
  ];

  router.patch(
    '/certificates/reorder',
    requirePermission('certificates:write'),
    async (req, res) => {
      const parsed = reorderIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid reorder list.' });
        return;
      }
      await applyReorder('certificates', req.user!.id, parsed.data.orderedIds);
      res.json({ reordered: true });
    }
  );

  router.post(
    '/certificates',
    requirePermission('certificates:write'),
    upload.fields([
      { name: 'file', maxCount: 1 },
      { name: 'logo', maxCount: 1 },
    ]),
    async (req, res) => {
      const parsed = certificateCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message || 'Invalid certificate metadata.',
        });
        return;
      }

      const uploadedMap = (req.files || {}) as Record<
        string,
        Express.Multer.File[] | undefined
      >;
      const certFile = uploadedMap.file?.[0];
      const logoFile = uploadedMap.logo?.[0];

      let safeFileName: string | null = null;
      let fileMime: string | null = null;
      let fileSize: number | null = null;
      let logoName: string | null = null;
      let logoMime: string | null = null;
      let logoSize: number | null = null;
      const nowIso = new Date().toISOString();

      try {
        if (certFile) {
          const stored = await storeUploadedAsset('certificates', certFile, nowIso);
          safeFileName = stored.safeFileName;
          fileMime = stored.fileMime;
          fileSize = stored.fileSize;
        }
        if (logoFile) {
          const storedLogo = await storeUploadedAsset(
            'logos',
            logoFile,
            nowIso,
            IMAGE_FORMATS
          );
          logoName = storedLogo.safeFileName;
          logoMime = storedLogo.fileMime;
          logoSize = storedLogo.fileSize;
        }
      } catch (err) {
        if (safeFileName) await removeStoredAsset('certificates', safeFileName);
        if (logoName) await removeStoredAsset('logos', logoName);
        res.status(400).json({
          error: err instanceof Error ? err.message : 'File validation failed.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO certificates (
          owner_id, title, kind, issuer, issued_date,
          credential_id, credential_url, description, skills,
          file_name, file_mime, file_size,
          logo_name, logo_mime, logo_size, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          logoName,
          logoMime,
          logoSize,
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
          logoName,
        },
      });

      logInfo('certificate_created', {
        certId: createdId,
        hasFile: Boolean(safeFileName),
        hasLogo: Boolean(logoName),
      });

      res.status(201).json({ id: createdId, fileName: safeFileName, logoName });
    }
  );

  router.patch(
    '/certificates/:id',
    requirePermission('certificates:write'),
    upload.fields([
      { name: 'file', maxCount: 1 },
      { name: 'logo', maxCount: 1 },
    ]),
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
        logo_name: string | null;
        logo_mime: string | null;
        logo_size: number | null;
      }>(
        `SELECT id, title, kind, issuer, issued_date, credential_id, credential_url,
                description, skills, file_name, file_mime, file_size,
                logo_name, logo_mime, logo_size
         FROM certificates WHERE id = ? AND owner_id = ? LIMIT 1`,
        [parsedId.data.id, ownerId]
      );

      if (!existing) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }

      const uploadedMap = (req.files || {}) as Record<
        string,
        Express.Multer.File[] | undefined
      >;
      const certFile = uploadedMap.file?.[0];
      const logoFile = uploadedMap.logo?.[0];

      let nextFileName: string | null = existing.file_name;
      let nextFileMime: string | null = existing.file_mime;
      let nextFileSize: number | null = existing.file_size;
      let oldFileToDelete: string | null = null;

      let nextLogoName: string | null = existing.logo_name;
      let nextLogoMime: string | null = existing.logo_mime;
      let nextLogoSize: number | null = existing.logo_size;
      let oldLogoToDelete: string | null = null;

      const nowIso = new Date().toISOString();

      try {
        if (certFile) {
          const stored = await storeUploadedAsset('certificates', certFile, nowIso);
          nextFileName = stored.safeFileName;
          nextFileMime = stored.fileMime;
          nextFileSize = stored.fileSize;
          if (existing.file_name && existing.file_name !== nextFileName) {
            oldFileToDelete = existing.file_name;
          }
        } else if (parsed.data.removeFile === 'true') {
          nextFileName = null;
          nextFileMime = null;
          nextFileSize = null;
          if (existing.file_name) oldFileToDelete = existing.file_name;
        }

        if (logoFile) {
          const storedLogo = await storeUploadedAsset(
            'logos',
            logoFile,
            nowIso,
            IMAGE_FORMATS
          );
          nextLogoName = storedLogo.safeFileName;
          nextLogoMime = storedLogo.fileMime;
          nextLogoSize = storedLogo.fileSize;
          if (existing.logo_name && existing.logo_name !== nextLogoName) {
            oldLogoToDelete = existing.logo_name;
          }
        } else if (parsed.data.removeLogo === 'true') {
          nextLogoName = null;
          nextLogoMime = null;
          nextLogoSize = null;
          if (existing.logo_name) oldLogoToDelete = existing.logo_name;
        }
      } catch (err) {
        if (nextFileName && nextFileName !== existing.file_name) {
          await removeStoredAsset('certificates', nextFileName);
        }
        if (nextLogoName && nextLogoName !== existing.logo_name) {
          await removeStoredAsset('logos', nextLogoName);
        }
        res.status(400).json({
          error: err instanceof Error ? err.message : 'File validation failed.',
        });
        return;
      }

      await db.execute(
        `UPDATE certificates
         SET title = ?, kind = ?, issuer = ?, issued_date = ?,
             credential_id = ?, credential_url = ?, description = ?, skills = ?,
             file_name = ?, file_mime = ?, file_size = ?,
             logo_name = ?, logo_mime = ?, logo_size = ?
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
          nextLogoName,
          nextLogoMime,
          nextLogoSize,
          parsedId.data.id,
          ownerId,
        ]
      );

      if (oldFileToDelete) await removeStoredAsset('certificates', oldFileToDelete);
      if (oldLogoToDelete) await removeStoredAsset('logos', oldLogoToDelete);

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_updated',
        resourceType: 'certificates',
        resourceId: String(parsedId.data.id),
        before: {
          title: existing.title,
          issuer: existing.issuer,
          fileName: existing.file_name,
          logoName: existing.logo_name,
        },
        after: {
          title: parsed.data.title,
          issuer: parsed.data.issuer,
          fileName: nextFileName,
          logoName: nextLogoName,
        },
      });

      logInfo('certificate_updated', {
        certId: parsedId.data.id,
        hasFile: Boolean(nextFileName),
        hasLogo: Boolean(nextLogoName),
      });

      res.json({
        id: parsedId.data.id,
        fileName: nextFileName,
        logoName: nextLogoName,
      });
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
        logo_name: string | null;
      }>(
        'SELECT id, title, file_name, logo_name FROM certificates WHERE id = ? AND owner_id = ? LIMIT 1',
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
        await removeStoredAsset('certificates', existing.file_name);
      }
      if (existing.logo_name) {
        await removeStoredAsset('logos', existing.logo_name);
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
    upload.single('image'),
    async (req, res) => {
      const parsed = projectCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid project data.',
        });
        return;
      }

      let imageName: string | null = null;
      let imageMime: string | null = null;
      let imageSize: number | null = null;
      const nowIso = new Date().toISOString();

      if (req.file) {
        try {
          const stored = await storeUploadedAsset(
            'projects',
            req.file,
            nowIso,
            IMAGE_FORMATS
          );
          imageName = stored.safeFileName;
          imageMime = stored.fileMime;
          imageSize = stored.fileSize;
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error ? err.message : 'Project image validation failed.',
          });
          return;
        }
      }

      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO projects (
          owner_id, title, period, category, summary, stack, metric, repo_url,
          image_name, image_mime, image_size, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ownerId,
          parsed.data.title,
          parsed.data.period,
          parsed.data.category,
          parsed.data.summary,
          parsed.data.stack,
          parsed.data.metric,
          parsed.data.repoUrl,
          imageName,
          imageMime,
          imageSize,
          nowIso,
        ]
      );

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'project_added',
        resourceType: 'projects',
        resourceId: String(createdId),
        after: { title: parsed.data.title, imageName },
      });

      res.status(201).json({ id: createdId, imageName });
    }
  );

  router.patch(
    '/projects/reorder',
    requirePermission('projects:write'),
    async (req, res) => {
      const parsed = reorderIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid reorder list.' });
        return;
      }
      await applyReorder('projects', req.user!.id, parsed.data.orderedIds);
      res.json({ reordered: true });
    }
  );

  router.patch(
    '/projects/:id',
    requirePermission('projects:write'),
    upload.single('image'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }

      const parsed = projectUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid project data.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const existing = await db.queryOne<{
        id: number;
        title: string;
        image_name: string | null;
        image_mime: string | null;
        image_size: number | null;
      }>(
        'SELECT id, title, image_name, image_mime, image_size FROM projects WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );

      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      let nextImageName: string | null = existing.image_name;
      let nextImageMime: string | null = existing.image_mime;
      let nextImageSize: number | null = existing.image_size;
      let oldImageToDelete: string | null = null;
      const nowIso = new Date().toISOString();

      if (req.file) {
        try {
          const stored = await storeUploadedAsset(
            'projects',
            req.file,
            nowIso,
            IMAGE_FORMATS
          );
          nextImageName = stored.safeFileName;
          nextImageMime = stored.fileMime;
          nextImageSize = stored.fileSize;
          if (existing.image_name && existing.image_name !== nextImageName) {
            oldImageToDelete = existing.image_name;
          }
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error ? err.message : 'Project image validation failed.',
          });
          return;
        }
      } else if (parsed.data.removeImage === 'true') {
        nextImageName = null;
        nextImageMime = null;
        nextImageSize = null;
        if (existing.image_name) {
          oldImageToDelete = existing.image_name;
        }
      }

      await db.execute(
        `UPDATE projects
         SET title = ?, period = ?, category = ?, summary = ?, stack = ?, metric = ?, repo_url = ?,
             image_name = ?, image_mime = ?, image_size = ?
         WHERE id = ? AND owner_id = ?`,
        [
          parsed.data.title,
          parsed.data.period,
          parsed.data.category,
          parsed.data.summary,
          parsed.data.stack,
          parsed.data.metric,
          parsed.data.repoUrl,
          nextImageName,
          nextImageMime,
          nextImageSize,
          parsedId.data.id,
          ownerId,
        ]
      );

      if (oldImageToDelete) {
        await removeStoredAsset('projects', oldImageToDelete);
      }

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'project_updated',
        resourceType: 'projects',
        resourceId: String(parsedId.data.id),
        before: { title: existing.title, imageName: existing.image_name },
        after: { title: parsed.data.title, imageName: nextImageName },
      });

      res.json({ id: parsedId.data.id, imageName: nextImageName });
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
      const before = await db.queryOne<{
        id: number;
        title: string;
        image_name: string | null;
      }>(
        'SELECT id, title, image_name FROM projects WHERE id = ? AND owner_id = ? LIMIT 1',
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

      if (before?.image_name) {
        await removeStoredAsset('projects', before.image_name);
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

  router.post(
    '/site-asset',
    requirePermission('customization:write'),
    upload.single('file'),
    async (req, res) => {
      const parsedKind = siteAssetKindSchema.safeParse(req.body);
      if (!parsedKind.success) {
        res.status(400).json({ error: 'Invalid site asset type.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file provided.' });
        return;
      }

      const allowedFormats: ReadonlyArray<'pdf' | 'png' | 'jpg' | 'webp'> =
        parsedKind.data.kind === 'resume' ? ['pdf'] : IMAGE_FORMATS;

      try {
        const stored = await storeUploadedAsset(
          'site',
          req.file,
          new Date().toISOString(),
          allowedFormats
        );
        const url = `/media/site/${encodeURIComponent(stored.safeFileName)}`;
        await recordAuditEvent(db, {
          userId: req.user!.id,
          action: 'site_asset_uploaded',
          resourceType: 'site_customization',
          resourceId: parsedKind.data.kind,
          after: { url, mime: stored.fileMime },
        });
        res.status(201).json({
          kind: parsedKind.data.kind,
          fileName: stored.safeFileName,
          url,
        });
      } catch (err) {
        res.status(400).json({
          error:
            err instanceof Error ? err.message : 'Asset validation failed.',
        });
      }
    }
  );

  function extractManagedSiteFileName(url: string): string | null {
    const match = /^\/media\/site\/([a-f0-9-]{36}\.(?:pdf|png|jpg|webp))$/.exec(
      url.trim()
    );
    return match ? match[1] : null;
  }

  async function cleanupReplacedSiteAssets(
    before: SiteCustomization,
    after: SiteCustomization
  ): Promise<void> {
    const trackedKeys = [
      'heroPortraitUrl',
      'heroPortraitHaloUrl',
      'heroBannerUrl',
      'resumePdfUrl',
      'heroTitleSpriteUrl',
    ] as const;

    for (const key of trackedKeys) {
      const prevUrl = before[key] || '';
      const nextUrl = after[key] || '';
      if (prevUrl && prevUrl !== nextUrl) {
        const oldFile = extractManagedSiteFileName(prevUrl);
        if (oldFile) {
          await removeStoredAsset('site', oldFile);
        }
      }
    }
  }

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
      await cleanupReplacedSiteAssets(before, parsed.data);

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
      await cleanupReplacedSiteAssets(before, DEFAULT_CUSTOMIZATION);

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

  router.get(
    '/resume-snapshots',
    requirePermission('profile:write'),
    async (req, res) => {
      const ownerId = req.user!.id;
      const snapshots = await db.queryAll(
        `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
         FROM resume_snapshots
         WHERE owner_id = ?
         ORDER BY id DESC
         LIMIT 2`,
        [ownerId]
      );
      res.setHeader('Cache-Control', 'no-store');
      res.json({ snapshots });
    }
  );

  router.post(
    '/resume-snapshots/generate',
    requirePermission('profile:write'),
    async (req, res) => {
      const ownerId = req.user!.id;
      const profile = await db.queryOne<ResumeProfileRow>(
        `SELECT full_name, email, phone, location, degree, institution, graduation_year,
                current_cgpa, cgpa_scale, current_semester, availability_status, objective,
                inter_institution, inter_board, inter_stream, inter_score, inter_year,
                school_institution, school_board, school_score, school_year
         FROM portfolio_profile WHERE owner_id = ? ORDER BY id ASC LIMIT 1`,
        [ownerId]
      );
      if (!profile) {
        res.status(404).json({ error: 'Portfolio profile not found.' });
        return;
      }

      const cgpaHistory = await db.queryAll<ResumeCgpaRow>(
        `SELECT semester_label, sgpa, cgpa, credits, recorded_date
         FROM cgpa_history WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
        [ownerId]
      );
      const projects = await db.queryAll<ResumeProjectRow>(
        `SELECT title, period, category, summary, stack, metric, repo_url
         FROM projects WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
        [ownerId]
      );
      const certificates = await db.queryAll<ResumeCertificateRow>(
        `SELECT title, kind, issuer, issued_date, credential_id, credential_url, skills
         FROM certificates WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
        [ownerId]
      );
      const customization = await getSiteCustomization(db, ownerId);

      const generated = buildResumeLatex({
        profile,
        cgpaHistory,
        projects,
        certificates,
        customization,
      });

      const nowIso = new Date().toISOString();
      const insertedId = await db.insertReturningId(
        `INSERT INTO resume_snapshots (owner_id, version_label, created_date_label, latex_source, summary_json, is_public, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        [
          ownerId,
          generated.versionLabel,
          generated.createdDateLabel,
          generated.latexSource,
          generated.summaryJson,
          nowIso,
        ]
      );

      // Enforce strictly 2 versions max in DB: Current + immediate Previous
      const existingRows = await db.queryAll<{ id: number }>(
        `SELECT id FROM resume_snapshots WHERE owner_id = ? ORDER BY id DESC`,
        [ownerId]
      );
      const staleIds = existingRows.slice(2).map((r) => r.id);
      for (const staleId of staleIds) {
        await db.execute(
          'DELETE FROM resume_snapshots WHERE id = ? AND owner_id = ?',
          [staleId, ownerId]
        );
      }

      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'resume_generated',
        resourceType: 'resume_snapshot',
        resourceId: String(insertedId),
        after: {
          versionLabel: generated.versionLabel,
          createdDateLabel: generated.createdDateLabel,
          prunedCount: staleIds.length,
        },
      });

      const snapshots = await db.queryAll(
        `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
         FROM resume_snapshots
         WHERE owner_id = ?
         ORDER BY id DESC
         LIMIT 2`,
        [ownerId]
      );

      res.status(201).json({
        generated: snapshots[0] || null,
        snapshots,
      });
    }
  );

  router.post(
    '/resume-snapshots/:id/publish',
    requirePermission('profile:write'),
    async (req, res) => {
      const idParam = idParamSchema.safeParse(req.params);
      if (!idParam.success) {
        res.status(400).json({ error: 'Invalid snapshot ID.' });
        return;
      }

      const ownerId = req.user!.id;
      const targetId = idParam.data.id;
      const existing = await db.queryOne<{ id: number; is_public: number }>(
        'SELECT id, is_public FROM resume_snapshots WHERE id = ? AND owner_id = ?',
        [targetId, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Resume snapshot not found.' });
        return;
      }

      const makePublic = Boolean((req.body as { isPublic?: unknown })?.isPublic);
      await db.execute(
        'UPDATE resume_snapshots SET is_public = 0 WHERE owner_id = ?',
        [ownerId]
      );
      if (makePublic) {
        await db.execute(
          'UPDATE resume_snapshots SET is_public = 1 WHERE id = ? AND owner_id = ?',
          [targetId, ownerId]
        );
      }

      await recordAuditEvent(db, {
        userId: ownerId,
        action: makePublic ? 'resume_published_public' : 'resume_unpublished_public',
        resourceType: 'resume_snapshot',
        resourceId: String(targetId),
        after: { isPublic: makePublic },
      });

      const snapshots = await db.queryAll(
        `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
         FROM resume_snapshots
         WHERE owner_id = ?
         ORDER BY id DESC
         LIMIT 2`,
        [ownerId]
      );
      res.json({ snapshots });
    }
  );

  return router;
}
