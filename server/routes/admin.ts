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
  achievementEntrySchema,
  certificateCreateSchema,
  certificateUpdateSchema,
  cgpaEntrySchema,
  experienceEntrySchema,
  idParamSchema,
  islandKeyParamSchema,
  islandSectionUpdateSchema,
  profileUpdateSchema,
  projectCreateSchema,
  projectUpdateSchema,
  reorderIdsSchema,
  siteAssetKindSchema,
  siteVersionSchema,
  skillEntrySchema,
  statusFlagsSchema,
} from '../utils/validation.js';
import {
  DEFAULT_CUSTOMIZATION,
  getActivePortfolioVersion,
  getSiteCustomization,
  saveSiteCustomization,
  setActivePortfolioVersion,
  SiteCustomization,
  siteCustomizationSchema,
} from '../utils/customization.js';
import {
  customizationV2Schema,
  DEFAULT_SITE_CUSTOMIZATION_V2,
  getSiteCustomizationV2,
  saveSiteCustomizationV2,
  SiteCustomizationConfigV2,
} from '../utils/customizationV2.js';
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
              logo_name, logo_mime, logo_size, sort_order, created_at,
              COALESCE(published, 1) AS published,
              COALESCE(featured, 0) AS featured
       FROM certificates WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const projects = await db.queryAll(
      `SELECT id, title, period, category, summary, stack, metric, repo_url,
              image_name, image_mime, image_size, sort_order,
              COALESCE(published, 1) AS published,
              COALESCE(featured, 0) AS featured
       FROM projects WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const experiences = await db.queryAll(
      `SELECT id, role, organization, period, location, summary, tags,
              COALESCE(published, 1) AS published,
              COALESCE(featured, 0) AS featured,
              sort_order, created_at
       FROM experiences WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const skills = await db.queryAll(
      `SELECT id, name, category, proficiency, summary,
              COALESCE(published, 1) AS published,
              COALESCE(featured, 0) AS featured,
              sort_order, created_at
       FROM skills_entries WHERE owner_id = ? ORDER BY sort_order ASC, id ASC`,
      [ownerId]
    );

    const achievements = await db.queryAll(
      `SELECT id, title, issuer, achieved_date, summary, metric,
              COALESCE(published, 1) AS published,
              COALESCE(featured, 0) AS featured,
              sort_order, created_at
       FROM achievements WHERE owner_id = ? ORDER BY sort_order ASC, id DESC`,
      [ownerId]
    );

    const islandSections = await db.queryAll(
      `SELECT id, island_key, island_number, title, subtitle, overview_summary,
              detail_notes, plate_label,
              COALESCE(published, 1) AS published,
              display_order, updated_at
       FROM island_sections WHERE owner_id = ? ORDER BY display_order ASC, island_number ASC`,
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

    const activeVersion = await getActivePortfolioVersion(db);
    const customization = await getSiteCustomization(db, ownerId);
    const customizationV2 = await getSiteCustomizationV2(db, ownerId);
    const auditChainStatus = await verifyAuditChain(db);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      activeVersion,
      profile,
      cgpaHistory,
      certificates,
      projects,
      experiences,
      skills,
      achievements,
      islandSections,
      auditLogs,
      customization,
      customizationV2,
      auditChainStatus,
      mfaEnabled: userSecurity?.totp_enabled === 1,
    });
  });

  router.get('/version', async (_req, res) => {
    const activeVersion = await getActivePortfolioVersion(db);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ activeVersion });
  });

  router.patch(
    '/version',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsed = siteVersionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'activeVersion must be "v1", "v2", or "v3".' });
        return;
      }
      const beforeVersion = await getActivePortfolioVersion(db);
      await setActivePortfolioVersion(db, parsed.data.activeVersion);
      await recordAuditEvent(db, {
        userId: req.user!.id,
        action: 'portfolio_version_changed',
        resourceType: 'site_settings',
        resourceId: '1',
        before: { activeVersion: beforeVersion },
        after: { activeVersion: parsed.data.activeVersion },
      });
      res.json({ activeVersion: parsed.data.activeVersion });
    }
  );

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
        integrity: chain,
        count: entries.length,
        entries,
        logs: entries,
      });
    }
  );

  router.patch(
    '/profile',
    requirePermission('profile:write'),
    async (req, res) => {
      const rawBody = (req.body || {}) as Record<string, unknown>;
      const normalizedBody: Record<string, unknown> = {
        fullName: rawBody.fullName ?? rawBody.full_name,
        email: rawBody.email,
        phone: rawBody.phone,
        location: rawBody.location,
        degree: rawBody.degree,
        institution: rawBody.institution,
        graduationYear: rawBody.graduationYear ?? rawBody.graduation_year,
        currentCgpa: rawBody.currentCgpa !== undefined ? rawBody.currentCgpa : rawBody.current_cgpa,
        cgpaScale: rawBody.cgpaScale ?? rawBody.cgpa_scale,
        currentSemester: rawBody.currentSemester ?? rawBody.current_semester,
        availabilityStatus: rawBody.availabilityStatus ?? rawBody.availability_status,
        objective: rawBody.objective,
        interInstitution: rawBody.interInstitution ?? rawBody.inter_institution,
        interBoard: rawBody.interBoard ?? rawBody.inter_board,
        interStream: rawBody.interStream ?? rawBody.inter_stream,
        interScore: rawBody.interScore ?? rawBody.inter_score,
        interYear: rawBody.interYear ?? rawBody.inter_year,
        schoolInstitution: rawBody.schoolInstitution ?? rawBody.school_institution,
        schoolBoard: rawBody.schoolBoard ?? rawBody.school_board,
        schoolScore: rawBody.schoolScore ?? rawBody.school_score,
        schoolYear: rawBody.schoolYear ?? rawBody.school_year,
      };
      const parsed = profileUpdateSchema.safeParse(normalizedBody);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid profile fields.',
        });
        return;
      }

      const ownerId = req.user!.id;
      const before = await db.queryOne<{
        full_name: string;
        email: string;
        phone: string;
        location: string;
        degree: string;
        institution: string;
        graduation_year: string;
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
        `SELECT full_name, email, phone, location, degree, institution, graduation_year,
                current_cgpa, cgpa_scale, current_semester, availability_status, objective,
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
         SET full_name = ?, email = ?, phone = ?, location = ?, degree = ?, institution = ?, graduation_year = ?,
             current_cgpa = ?, cgpa_scale = ?, current_semester = ?,
             availability_status = ?, objective = ?,
             inter_institution = ?, inter_board = ?, inter_stream = ?, inter_score = ?, inter_year = ?,
             school_institution = ?, school_board = ?, school_score = ?, school_year = ?,
             updated_at = ?
         WHERE owner_id = ?`,
        [
          parsed.data.fullName ?? before.full_name,
          parsed.data.email ?? before.email,
          parsed.data.phone ?? before.phone,
          parsed.data.location ?? before.location,
          parsed.data.degree ?? before.degree,
          parsed.data.institution ?? before.institution,
          parsed.data.graduationYear ?? before.graduation_year,
          nextCgpa,
          parsed.data.cgpaScale ?? before.cgpa_scale,
          parsed.data.currentSemester ?? before.current_semester,
          parsed.data.availabilityStatus ?? before.availability_status,
          parsed.data.objective ?? before.objective,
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
    const rawBody = (req.body || {}) as Record<string, unknown>;
    const parsed = cgpaEntrySchema.safeParse({
      semesterLabel: rawBody.semesterLabel ?? rawBody.semester_label,
      sgpa: rawBody.sgpa,
      cgpa: rawBody.cgpa,
      credits: rawBody.credits,
      recordedDate: rawBody.recordedDate ?? rawBody.recorded_date ?? '',
      notes: rawBody.notes ?? '',
    });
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
    experiences:
      'UPDATE experiences SET sort_order = ? WHERE id = ? AND owner_id = ?',
    skills_entries:
      'UPDATE skills_entries SET sort_order = ? WHERE id = ? AND owner_id = ?',
    achievements:
      'UPDATE achievements SET sort_order = ? WHERE id = ? AND owner_id = ?',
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
      const rawCertBody = (req.body || {}) as Record<string, unknown>;
      const parsed = certificateCreateSchema.safeParse({
        ...rawCertBody,
        issuedDate: rawCertBody.issuedDate ?? rawCertBody.issued_date,
        credentialId: rawCertBody.credentialId ?? rawCertBody.credential_id ?? '',
        credentialUrl: rawCertBody.credentialUrl ?? rawCertBody.credential_url ?? '',
      });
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

      const rawCertBody = (req.body || {}) as Record<string, unknown>;
      const parsed = certificateUpdateSchema.safeParse({
        ...rawCertBody,
        issuedDate: rawCertBody.issuedDate ?? rawCertBody.issued_date,
        credentialId: rawCertBody.credentialId ?? rawCertBody.credential_id ?? '',
        credentialUrl: rawCertBody.credentialUrl ?? rawCertBody.credential_url ?? '',
      });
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
      const rawProjBody = (req.body || {}) as Record<string, unknown>;
      const parsed = projectCreateSchema.safeParse({
        ...rawProjBody,
        repoUrl: rawProjBody.repoUrl ?? rawProjBody.repo_url ?? '',
      });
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

      const rawProjBody = (req.body || {}) as Record<string, unknown>;
      const parsed = projectUpdateSchema.safeParse({
        ...rawProjBody,
        repoUrl: rawProjBody.repoUrl ?? rawProjBody.repo_url ?? '',
      });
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

  router.patch(
    '/certificates/:id/status',
    requirePermission('certificates:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid certificate identifier.' });
        return;
      }
      const parsed = statusFlagsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status flags.' });
        return;
      }
      const ownerId = req.user!.id;
      const existing = await db.queryOne<{ id: number; published: number; featured: number }>(
        'SELECT id, COALESCE(published, 1) AS published, COALESCE(featured, 0) AS featured FROM certificates WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Certificate not found.' });
        return;
      }
      const nextPublished = parsed.data.published ?? existing.published;
      const nextFeatured = parsed.data.featured ?? existing.featured;
      await db.execute(
        'UPDATE certificates SET published = ?, featured = ? WHERE id = ? AND owner_id = ?',
        [nextPublished, nextFeatured, parsedId.data.id, ownerId]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'certificate_status_updated',
        resourceType: 'certificates',
        resourceId: String(parsedId.data.id),
        before: { published: existing.published, featured: existing.featured },
        after: { published: nextPublished, featured: nextFeatured },
      });
      res.json({ id: parsedId.data.id, published: nextPublished, featured: nextFeatured });
    }
  );

  router.patch(
    '/projects/:id/status',
    requirePermission('projects:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid project identifier.' });
        return;
      }
      const parsed = statusFlagsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status flags.' });
        return;
      }
      const ownerId = req.user!.id;
      const existing = await db.queryOne<{ id: number; published: number; featured: number }>(
        'SELECT id, COALESCE(published, 1) AS published, COALESCE(featured, 0) AS featured FROM projects WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const nextPublished = parsed.data.published ?? existing.published;
      const nextFeatured = parsed.data.featured ?? existing.featured;
      await db.execute(
        'UPDATE projects SET published = ?, featured = ? WHERE id = ? AND owner_id = ?',
        [nextPublished, nextFeatured, parsedId.data.id, ownerId]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'project_status_updated',
        resourceType: 'projects',
        resourceId: String(parsedId.data.id),
        before: { published: existing.published, featured: existing.featured },
        after: { published: nextPublished, featured: nextFeatured },
      });
      res.json({ id: parsedId.data.id, published: nextPublished, featured: nextFeatured });
    }
  );

  router.post(
    '/experiences',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsed = experienceEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid experience payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO experiences (
          owner_id, role, organization, period, location, summary, tags,
          published, featured, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ownerId,
          parsed.data.role,
          parsed.data.organization,
          parsed.data.period,
          parsed.data.location,
          parsed.data.summary,
          parsed.data.tags,
          parsed.data.published ?? 1,
          parsed.data.featured ?? 0,
          new Date().toISOString(),
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'experience_added',
        resourceType: 'experiences',
        resourceId: String(createdId),
        after: parsed.data,
      });
      res.status(201).json({ id: createdId });
    }
  );

  router.patch(
    '/experiences/:id',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid experience identifier.' });
        return;
      }
      const parsed = experienceEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid experience payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const existing = await db.queryOne<{ id: number; published: number; featured: number }>(
        'SELECT id, COALESCE(published, 1) AS published, COALESCE(featured, 0) AS featured FROM experiences WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Experience not found.' });
        return;
      }
      await db.execute(
        `UPDATE experiences
         SET role = ?, organization = ?, period = ?, location = ?, summary = ?, tags = ?,
             published = ?, featured = ?
         WHERE id = ? AND owner_id = ?`,
        [
          parsed.data.role,
          parsed.data.organization,
          parsed.data.period,
          parsed.data.location,
          parsed.data.summary,
          parsed.data.tags,
          parsed.data.published ?? existing.published,
          parsed.data.featured ?? existing.featured,
          parsedId.data.id,
          ownerId,
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'experience_updated',
        resourceType: 'experiences',
        resourceId: String(parsedId.data.id),
        after: parsed.data,
      });
      res.json({ id: parsedId.data.id });
    }
  );

  router.delete(
    '/experiences/:id',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid experience identifier.' });
        return;
      }
      const ownerId = req.user!.id;
      const result = await db.execute(
        'DELETE FROM experiences WHERE id = ? AND owner_id = ?',
        [parsedId.data.id, ownerId]
      );
      if (result.changes === 0) {
        res.status(404).json({ error: 'Experience not found.' });
        return;
      }
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'experience_deleted',
        resourceType: 'experiences',
        resourceId: String(parsedId.data.id),
      });
      res.json({ deleted: true });
    }
  );

  router.patch(
    '/experiences/reorder',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsed = reorderIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid reorder list.' });
        return;
      }
      await applyReorder('experiences', req.user!.id, parsed.data.orderedIds);
      res.json({ reordered: true });
    }
  );

  router.post(
    '/skills',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsed = skillEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO skills_entries (
          owner_id, name, category, proficiency, summary,
          published, featured, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ownerId,
          parsed.data.name,
          parsed.data.category,
          parsed.data.proficiency,
          parsed.data.summary,
          parsed.data.published ?? 1,
          parsed.data.featured ?? 0,
          new Date().toISOString(),
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'skill_added',
        resourceType: 'skills_entries',
        resourceId: String(createdId),
        after: parsed.data,
      });
      res.status(201).json({ id: createdId });
    }
  );

  router.patch(
    '/skills/:id',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid skill identifier.' });
        return;
      }
      const parsed = skillEntrySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const existing = await db.queryOne<{ id: number; published: number; featured: number }>(
        'SELECT id, COALESCE(published, 1) AS published, COALESCE(featured, 0) AS featured FROM skills_entries WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Skill not found.' });
        return;
      }
      await db.execute(
        `UPDATE skills_entries
         SET name = ?, category = ?, proficiency = ?, summary = ?,
             published = ?, featured = ?
         WHERE id = ? AND owner_id = ?`,
        [
          parsed.data.name,
          parsed.data.category,
          parsed.data.proficiency,
          parsed.data.summary,
          parsed.data.published ?? existing.published,
          parsed.data.featured ?? existing.featured,
          parsedId.data.id,
          ownerId,
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'skill_updated',
        resourceType: 'skills_entries',
        resourceId: String(parsedId.data.id),
        after: parsed.data,
      });
      res.json({ id: parsedId.data.id });
    }
  );

  router.delete(
    '/skills/:id',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid skill identifier.' });
        return;
      }
      const ownerId = req.user!.id;
      const result = await db.execute(
        'DELETE FROM skills_entries WHERE id = ? AND owner_id = ?',
        [parsedId.data.id, ownerId]
      );
      if (result.changes === 0) {
        res.status(404).json({ error: 'Skill not found.' });
        return;
      }
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'skill_deleted',
        resourceType: 'skills_entries',
        resourceId: String(parsedId.data.id),
      });
      res.json({ deleted: true });
    }
  );

  router.patch(
    '/skills/reorder',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsed = reorderIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid reorder list.' });
        return;
      }
      await applyReorder('skills_entries', req.user!.id, parsed.data.orderedIds);
      res.json({ reordered: true });
    }
  );

  router.post(
    '/achievements',
    requirePermission('profile:write'),
    async (req, res) => {
      const rawBody = (req.body || {}) as Record<string, unknown>;
      const parsed = achievementEntrySchema.safeParse({
        ...rawBody,
        achievedDate: rawBody.achievedDate ?? rawBody.achieved_date ?? '',
      });
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid achievement payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const createdId = await db.insertReturningId(
        `INSERT INTO achievements (
          owner_id, title, issuer, achieved_date, summary, metric,
          published, featured, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          ownerId,
          parsed.data.title,
          parsed.data.issuer,
          parsed.data.achievedDate,
          parsed.data.summary,
          parsed.data.metric,
          parsed.data.published ?? 1,
          parsed.data.featured ?? 0,
          new Date().toISOString(),
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'achievement_added',
        resourceType: 'achievements',
        resourceId: String(createdId),
        after: parsed.data,
      });
      res.status(201).json({ id: createdId });
    }
  );

  router.patch(
    '/achievements/:id',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid achievement identifier.' });
        return;
      }
      const rawBody = (req.body || {}) as Record<string, unknown>;
      const parsed = achievementEntrySchema.safeParse({
        ...rawBody,
        achievedDate: rawBody.achievedDate ?? rawBody.achieved_date ?? '',
      });
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid achievement payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const existing = await db.queryOne<{ id: number; published: number; featured: number }>(
        'SELECT id, COALESCE(published, 1) AS published, COALESCE(featured, 0) AS featured FROM achievements WHERE id = ? AND owner_id = ? LIMIT 1',
        [parsedId.data.id, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Achievement not found.' });
        return;
      }
      await db.execute(
        `UPDATE achievements
         SET title = ?, issuer = ?, achieved_date = ?, summary = ?, metric = ?,
             published = ?, featured = ?
         WHERE id = ? AND owner_id = ?`,
        [
          parsed.data.title,
          parsed.data.issuer,
          parsed.data.achievedDate,
          parsed.data.summary,
          parsed.data.metric,
          parsed.data.published ?? existing.published,
          parsed.data.featured ?? existing.featured,
          parsedId.data.id,
          ownerId,
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'achievement_updated',
        resourceType: 'achievements',
        resourceId: String(parsedId.data.id),
        after: parsed.data,
      });
      res.json({ id: parsedId.data.id });
    }
  );

  router.delete(
    '/achievements/:id',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsedId = idParamSchema.safeParse(req.params);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid achievement identifier.' });
        return;
      }
      const ownerId = req.user!.id;
      const result = await db.execute(
        'DELETE FROM achievements WHERE id = ? AND owner_id = ?',
        [parsedId.data.id, ownerId]
      );
      if (result.changes === 0) {
        res.status(404).json({ error: 'Achievement not found.' });
        return;
      }
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'achievement_deleted',
        resourceType: 'achievements',
        resourceId: String(parsedId.data.id),
      });
      res.json({ deleted: true });
    }
  );

  router.patch(
    '/achievements/reorder',
    requirePermission('profile:write'),
    async (req, res) => {
      const parsed = reorderIdsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid reorder list.' });
        return;
      }
      await applyReorder('achievements', req.user!.id, parsed.data.orderedIds);
      res.json({ reordered: true });
    }
  );

  router.patch(
    '/islands/:key',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsedKey = islandKeyParamSchema.safeParse(req.params);
      if (!parsedKey.success) {
        res.status(400).json({ error: 'Invalid island key.' });
        return;
      }
      const rawBody = (req.body || {}) as Record<string, unknown>;
      const parsed = islandSectionUpdateSchema.safeParse({
        ...rawBody,
        overviewSummary: rawBody.overviewSummary ?? rawBody.overview_summary,
        detailNotes: rawBody.detailNotes ?? rawBody.detail_notes ?? '',
        plateLabel: rawBody.plateLabel ?? rawBody.plate_label,
      });
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid island section payload.' });
        return;
      }
      const ownerId = req.user!.id;
      const existing = await db.queryOne<{ id: number; published: number }>(
        'SELECT id, COALESCE(published, 1) AS published FROM island_sections WHERE island_key = ? AND owner_id = ? LIMIT 1',
        [parsedKey.data.key, ownerId]
      );
      if (!existing) {
        res.status(404).json({ error: 'Island section not found.' });
        return;
      }
      const nowIso = new Date().toISOString();
      await db.execute(
        `UPDATE island_sections
         SET title = ?, subtitle = ?, overview_summary = ?, detail_notes = ?, plate_label = ?,
             published = ?, updated_at = ?
         WHERE island_key = ? AND owner_id = ?`,
        [
          parsed.data.title,
          parsed.data.subtitle,
          parsed.data.overviewSummary,
          parsed.data.detailNotes,
          parsed.data.plateLabel,
          parsed.data.published ?? existing.published,
          nowIso,
          parsedKey.data.key,
          ownerId,
        ]
      );
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'island_section_updated',
        resourceType: 'island_sections',
        resourceId: parsedKey.data.key,
        after: parsed.data,
      });
      res.json({ islandKey: parsedKey.data.key });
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

  function collectV2AssetFileNames(configV2: SiteCustomizationConfigV2): string[] {
    const out: string[] = [];
    for (const val of Object.values(configV2.assets)) {
      if (typeof val === 'string') {
        const fn = extractManagedSiteFileName(val);
        if (fn) out.push(fn);
      } else if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === 'string') {
            const fn = extractManagedSiteFileName(item);
            if (fn) out.push(fn);
          }
        }
      } else if (val && typeof val === 'object') {
        for (const item of Object.values(val as Record<string, unknown>)) {
          if (typeof item === 'string') {
            const fn = extractManagedSiteFileName(item);
            if (fn) out.push(fn);
          }
        }
      }
    }
    for (const meta of Object.values(configV2.layout?.slideMeta ?? {})) {
      if (meta?.doodleUrl) {
        const fn = extractManagedSiteFileName(meta.doodleUrl);
        if (fn) out.push(fn);
      }
    }
    for (const ach of configV2.skills?.achievements ?? []) {
      if (ach?.imageUrl) {
        const fn = extractManagedSiteFileName(ach.imageUrl);
        if (fn) out.push(fn);
      }
    }
    return out;
  }

  async function cleanupReplacedSiteAssetsV2(
    before: SiteCustomizationConfigV2,
    after: SiteCustomizationConfigV2
  ): Promise<void> {
    const afterSet = new Set(collectV2AssetFileNames(after));
    for (const prevFile of collectV2AssetFileNames(before)) {
      if (!afterSet.has(prevFile)) {
        await removeStoredAsset('site', prevFile);
      }
    }
  }

  router.post(
    '/v2/site-asset',
    requirePermission('customization:write'),
    upload.single('file'),
    async (req, res) => {
      const kind = String((req.body as { kind?: unknown })?.kind ?? '').trim();
      const ownerId = req.user!.id;

      if (kind === 'bakedSkillLogo') {
        if (!req.file) {
          res.status(400).json({ error: 'File upload is required.' });
          return;
        }
        const sourceUrl = String((req.body as { sourceUrl?: unknown })?.sourceUrl ?? '').trim();
        try {
          const stored = await storeUploadedAsset(
            'site',
            req.file,
            new Date().toISOString(),
            IMAGE_FORMATS
          );
          const url = `/media/site/${encodeURIComponent(stored.safeFileName)}`;
          const currentConfig = await getSiteCustomizationV2(db, ownerId);
          const prevBaked = { ...(currentConfig.assets.bakedSkillLogos ?? {}) };
          const oldBakedUrl = sourceUrl ? prevBaked[sourceUrl] : undefined;
          if (sourceUrl) {
            prevBaked[sourceUrl] = url;
          }
          const nextConfig: SiteCustomizationConfigV2 = {
            ...currentConfig,
            assets: {
              ...currentConfig.assets,
              bakedSkillLogos: prevBaked,
            },
          };
          await saveSiteCustomizationV2(db, ownerId, nextConfig);
          if (oldBakedUrl && oldBakedUrl !== url) {
            const oldFile = extractManagedSiteFileName(oldBakedUrl);
            if (oldFile) await removeStoredAsset('site', oldFile);
          }
          await recordAuditEvent(db, {
            userId: ownerId,
            action: 'site_asset_v2_baked_logo',
            resourceType: 'site_customization',
            resourceId: kind,
            after: { kind, sourceUrl, url },
          });
          res.status(201).json({ url, kind, customization: nextConfig });
        } catch (err) {
          res.status(400).json({
            error: err instanceof Error ? err.message : 'Baked logo upload failed.',
          });
        }
        return;
      }

      if (
        kind === 'slideDoodle' ||
        kind === 'heroNameDrawing' ||
        kind === 'achievementMedia' ||
        kind === 'customBallSprite' ||
        kind === 'animation'
      ) {
        if (!req.file) {
          res.status(400).json({ error: 'File upload is required.' });
          return;
        }
        try {
          const stored = await storeUploadedAsset(
            'site',
            req.file,
            new Date().toISOString(),
            IMAGE_FORMATS
          );
          const url = `/media/site/${encodeURIComponent(stored.safeFileName)}`;
          await recordAuditEvent(db, {
            userId: ownerId,
            action: 'site_asset_v2_doodle_uploaded',
            resourceType: 'site_customization',
            resourceId: kind,
            after: { kind, url },
          });
          res.status(201).json({ url, kind });
        } catch (err) {
          res.status(400).json({
            error: err instanceof Error ? err.message : 'Asset upload failed.',
          });
        }
        return;
      }

      if (kind === 'skillLogo') {
        if (!req.file) {
          res.status(400).json({ error: 'File upload is required.' });
          return;
        }
        try {
          const stored = await storeUploadedAsset(
            'site',
            req.file,
            new Date().toISOString(),
            IMAGE_FORMATS
          );
          const url = `/media/site/${encodeURIComponent(stored.safeFileName)}`;
          const currentConfig = await getSiteCustomizationV2(db, ownerId);
          const existingLogos = Array.isArray(currentConfig.assets.skillLogos)
            ? currentConfig.assets.skillLogos
            : [];
          const nextConfig: SiteCustomizationConfigV2 = {
            ...currentConfig,
            assets: {
              ...currentConfig.assets,
              skillLogos: [...existingLogos, url].slice(0, 24),
            },
          };
          await saveSiteCustomizationV2(db, ownerId, nextConfig);
          await recordAuditEvent(db, {
            userId: ownerId,
            action: 'site_asset_v2_uploaded',
            resourceType: 'site_customization',
            resourceId: kind,
            after: { kind, url },
          });
          res.status(201).json({ url, kind, customization: nextConfig });
        } catch (err) {
          res.status(400).json({
            error: err instanceof Error ? err.message : 'Asset validation failed.',
          });
        }
        return;
      }

      const bgKindMap: Record<string, 'spring' | 'rainy' | 'fall' | 'snow' | 'summer' | 'night'> = {
        v3BgSpring: 'spring',
        v3BgRainy: 'rainy',
        v3BgFall: 'fall',
        v3BgSnow: 'snow',
        v3BgSummer: 'summer',
        v3BgNight: 'night',
      };
      const bgSeason = bgKindMap[kind];
      if (bgSeason) {
        if (!req.file) {
          res.status(400).json({ error: 'File upload is required.' });
          return;
        }
        try {
          const stored = await storeUploadedAsset(
            'site',
            req.file,
            new Date().toISOString(),
            IMAGE_FORMATS
          );
          const url = `/media/site/${encodeURIComponent(stored.safeFileName)}`;
          const currentConfig = await getSiteCustomizationV2(db, ownerId);
          const oldUrl = currentConfig.assets.v3Backgrounds?.[bgSeason];
          const oldFile = oldUrl ? extractManagedSiteFileName(oldUrl) : null;
          const nextConfig: SiteCustomizationConfigV2 = {
            ...currentConfig,
            assets: {
              ...currentConfig.assets,
              v3Backgrounds: {
                ...(currentConfig.assets.v3Backgrounds ?? {}),
                [bgSeason]: url,
              },
            },
          };
          await saveSiteCustomizationV2(db, ownerId, nextConfig);
          if (oldFile && oldFile !== stored.safeFileName) {
            await removeStoredAsset('site', oldFile);
          }
          await recordAuditEvent(db, {
            userId: ownerId,
            action: 'site_asset_v2_uploaded',
            resourceType: 'site_customization',
            resourceId: kind,
            after: { kind, bgSeason, url },
          });
          res.status(201).json({ url, kind, customization: nextConfig });
        } catch (err) {
          res.status(400).json({
            error: err instanceof Error ? err.message : 'Backdrop upload failed.',
          });
        }
        return;
      }

      const kindFieldMap: Record<
        string,
        {
          assetKey:
            | 'portraitUrl'
            | 'bannerUrl'
            | 'resumePdfUrl'
            | 'tubLogoUrl'
            | 'backgroundWallpaperUrl'
            | 'v3SkinUrl';
          allowed: ReadonlyArray<'pdf' | 'png' | 'jpg' | 'webp'>;
        }
      > = {
        portrait: { assetKey: 'portraitUrl', allowed: IMAGE_FORMATS },
        banner: { assetKey: 'bannerUrl', allowed: IMAGE_FORMATS },
        tubLogo: { assetKey: 'tubLogoUrl', allowed: IMAGE_FORMATS },
        backgroundWallpaper: { assetKey: 'backgroundWallpaperUrl', allowed: IMAGE_FORMATS },
        v3Skin: { assetKey: 'v3SkinUrl', allowed: ['png'] },
        resumePdf: { assetKey: 'resumePdfUrl', allowed: ['pdf'] },
      };

      const spec = kindFieldMap[kind];
      if (!spec) {
        res.status(400).json({ error: 'Unsupported V2 site asset kind.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'File upload is required.' });
        return;
      }

      try {
        const stored = await storeUploadedAsset(
          'site',
          req.file,
          new Date().toISOString(),
          spec.allowed
        );
        const url = `/media/site/${encodeURIComponent(stored.safeFileName)}`;
        const currentConfig = await getSiteCustomizationV2(db, ownerId);
        const oldUrl = currentConfig.assets[spec.assetKey];
        const oldFile = oldUrl ? extractManagedSiteFileName(oldUrl) : null;
        const nextConfig: SiteCustomizationConfigV2 = {
          ...currentConfig,
          assets: {
            ...currentConfig.assets,
            [spec.assetKey]: url,
          },
        };
        await saveSiteCustomizationV2(db, ownerId, nextConfig);
        if (oldFile && oldFile !== stored.safeFileName) {
          await removeStoredAsset('site', oldFile);
        }
        await recordAuditEvent(db, {
          userId: ownerId,
          action: 'site_asset_v2_uploaded',
          resourceType: 'site_customization',
          resourceId: kind,
          after: { kind, url },
        });
        res.status(201).json({ url, kind, customization: nextConfig });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Asset validation failed.',
        });
      }
    }
  );

  router.put(
    '/v2/customization',
    requirePermission('customization:write'),
    async (req, res) => {
      const parsed = customizationV2Schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error:
            parsed.error.issues[0]?.message ||
            'Invalid V2 customization payload.',
        });
        return;
      }
      const ownerId = req.user!.id;
      const before = await getSiteCustomizationV2(db, ownerId);
      await saveSiteCustomizationV2(db, ownerId, parsed.data);
      await cleanupReplacedSiteAssetsV2(before, parsed.data);
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'customization_v2_updated',
        resourceType: 'site_customization',
        resourceId: String(ownerId),
        before: { themePreset: before.themePreset },
        after: { themePreset: parsed.data.themePreset },
      });
      res.json({ updated: true, customization: parsed.data });
    }
  );

  router.post(
    '/v2/customization/reset',
    requirePermission('customization:write'),
    async (req, res) => {
      const ownerId = req.user!.id;
      const before = await getSiteCustomizationV2(db, ownerId);
      await saveSiteCustomizationV2(db, ownerId, DEFAULT_SITE_CUSTOMIZATION_V2);
      await cleanupReplacedSiteAssetsV2(before, DEFAULT_SITE_CUSTOMIZATION_V2);
      await recordAuditEvent(db, {
        userId: ownerId,
        action: 'customization_v2_reset',
        resourceType: 'site_customization',
        resourceId: String(ownerId),
        before: { themePreset: before.themePreset },
        after: { themePreset: DEFAULT_SITE_CUSTOMIZATION_V2.themePreset },
      });
      res.json({ reset: true, customization: DEFAULT_SITE_CUSTOMIZATION_V2 });
    }
  );

  function formatResumeSnapshots<T extends { summary_json: string; is_public: number | boolean }>(
    rows: T[]
  ) {
    return rows.map((row) => {
      let summary: unknown = null;
      try {
        summary = JSON.parse(row.summary_json);
      } catch {
        summary = null;
      }
      return {
        ...row,
        is_public: Number(row.is_public) === 1 ? 1 : 0,
        summary,
      };
    });
  }

  router.get(
    '/resume-snapshots',
    requirePermission('profile:write'),
    async (req, res) => {
      const ownerId = req.user!.id;
      const rawSnapshots = await db.queryAll<{
        id: number;
        version_label: string;
        created_date_label: string;
        latex_source: string;
        summary_json: string;
        is_public: number;
        created_at: string;
      }>(
        `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
         FROM resume_snapshots
         WHERE owner_id = ?
         ORDER BY id DESC
         LIMIT 2`,
        [ownerId]
      );
      res.setHeader('Cache-Control', 'no-store');
      res.json({ snapshots: formatResumeSnapshots(rawSnapshots) });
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

      const rawSnapshots = await db.queryAll<{
        id: number;
        version_label: string;
        created_date_label: string;
        latex_source: string;
        summary_json: string;
        is_public: number;
        created_at: string;
      }>(
        `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
         FROM resume_snapshots
         WHERE owner_id = ?
         ORDER BY id DESC
         LIMIT 2`,
        [ownerId]
      );
      const snapshots = formatResumeSnapshots(rawSnapshots);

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

      const rawSnapshots = await db.queryAll<{
        id: number;
        version_label: string;
        created_date_label: string;
        latex_source: string;
        summary_json: string;
        is_public: number;
        created_at: string;
      }>(
        `SELECT id, version_label, created_date_label, latex_source, summary_json, is_public, created_at
         FROM resume_snapshots
         WHERE owner_id = ?
         ORDER BY id DESC
         LIMIT 2`,
        [ownerId]
      );
      res.json({ snapshots: formatResumeSnapshots(rawSnapshots) });
    }
  );

  // Versioned rollback snapshots (aesthetics + data)
  router.get('/snapshots', async (_req, res) => {
    try {
      await db.execute(
        `CREATE TABLE IF NOT EXISTS portfolio_rollback_snapshots (
          version_tag TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          snapshot_json TEXT NOT NULL
        )`,
        []
      );
      const rows = await db.queryAll<{ version_tag: string; created_at: string }>(
        'SELECT version_tag, created_at FROM portfolio_rollback_snapshots ORDER BY created_at DESC LIMIT 30',
        []
      );
      res.json({ versions: rows });
    } catch {
      res.status(500).json({ error: 'Unable to list version snapshots.' });
    }
  });

  router.post('/snapshots', async (req, res) => {
    const rawTag = typeof req.body?.versionTag === 'string' ? req.body.versionTag.trim() : '';
    if (!/^[a-zA-Z0-9._-]{1,32}$/.test(rawTag)) {
      res.status(400).json({ error: 'Invalid version tag (use e.g. 1.0.2).' });
      return;
    }
    try {
      await db.execute(
        `CREATE TABLE IF NOT EXISTS portfolio_rollback_snapshots (
          version_tag TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          snapshot_json TEXT NOT NULL
        )`,
        []
      );
      const profile = await db.queryAll('SELECT * FROM portfolio_profile', []);
      const cgpa = await db.queryAll('SELECT * FROM cgpa_history ORDER BY id', []);
      const certs = await db.queryAll(
        'SELECT id, owner_id, title, kind, issuer, issued_date, credential_id, credential_url, description, skills, file_name, file_mime, file_size, logo_name, logo_mime, logo_size, sort_order, created_at FROM certificates ORDER BY sort_order, id',
        []
      );
      const projs = await db.queryAll(
        'SELECT id, owner_id, title, period, category, summary, stack, metric, repo_url, sort_order, created_at, image_name, image_mime, image_size FROM projects ORDER BY sort_order, id',
        []
      );
      const cust = await db.queryAll('SELECT * FROM site_customization ORDER BY id', []);
      const settings = await db.queryAll('SELECT * FROM site_settings', []);
      const islandSections = await db.queryAll('SELECT * FROM island_sections ORDER BY island_number', []);
      const now = new Date().toISOString();
      const payload = JSON.stringify({ profile, cgpa, certs, projs, cust, settings, islandSections });

      const existing = await db.queryOne<{ version_tag: string }>(
        'SELECT version_tag FROM portfolio_rollback_snapshots WHERE version_tag = ? LIMIT 1',
        [rawTag]
      );
      if (existing) {
        await db.execute(
          'UPDATE portfolio_rollback_snapshots SET created_at = ?, snapshot_json = ? WHERE version_tag = ?',
          [now, payload, rawTag]
        );
      } else {
        await db.execute(
          'INSERT INTO portfolio_rollback_snapshots (version_tag, created_at, snapshot_json) VALUES (?, ?, ?)',
          [rawTag, now, payload]
        );
      }
      const rows = await db.queryAll<{ version_tag: string; created_at: string }>(
        'SELECT version_tag, created_at FROM portfolio_rollback_snapshots ORDER BY created_at DESC LIMIT 30',
        []
      );
      res.json({ ok: true, versions: rows });
    } catch {
      res.status(500).json({ error: 'Unable to save version snapshot.' });
    }
  });

  router.post('/snapshots/restore', async (req, res) => {
    const rawTag = typeof req.body?.versionTag === 'string' ? req.body.versionTag.trim() : '';
    if (!rawTag) {
      res.status(400).json({ error: 'versionTag is required.' });
      return;
    }
    try {
      const row = await db.queryOne<{ snapshot_json: string }>(
        'SELECT snapshot_json FROM portfolio_rollback_snapshots WHERE version_tag = ? LIMIT 1',
        [rawTag]
      );
      if (!row) {
        res.status(404).json({ error: `Snapshot ${rawTag} not found.` });
        return;
      }
      const now = new Date().toISOString();
      // Preserve safety backup of current live state before applying any rollback
      const curCust = await db.queryAll('SELECT * FROM site_customization ORDER BY id', []);
      const curIslands = await db.queryAll('SELECT * FROM island_sections ORDER BY island_number', []);
      const curProfile = await db.queryAll('SELECT * FROM portfolio_profile', []);
      const backupTag = `auto-backup-${now.replace(/[^0-9]/g, '').slice(0, 14)}`;
      await db.execute(
        'INSERT INTO portfolio_rollback_snapshots (version_tag, created_at, snapshot_json) VALUES (?, ?, ?)',
        [backupTag, now, JSON.stringify({ cust: curCust, islandSections: curIslands, profile: curProfile })]
      );

      const parsed = JSON.parse(row.snapshot_json) as {
        cust?: Array<{ id: number; version: string; config_json: string }>;
        islandSections?: Array<{
          island_key: string;
          title: string;
          subtitle: string;
          overview_summary: string;
          detail_notes: string;
          plate_label: string;
          published?: number;
        }>;
      };
      if (Array.isArray(parsed.cust)) {
        for (const c of parsed.cust) {
          await db.execute(
            'UPDATE site_customization SET config_json = ?, updated_at = ? WHERE version = ?',
            [c.config_json, now, c.version]
          );
        }
      }
      if (Array.isArray(parsed.islandSections)) {
        for (const isl of parsed.islandSections) {
          await db.execute(
            `UPDATE island_sections
             SET title = ?, subtitle = ?, overview_summary = ?, detail_notes = ?, plate_label = ?, published = ?, updated_at = ?
             WHERE island_key = ?`,
            [
              isl.title,
              isl.subtitle,
              isl.overview_summary,
              isl.detail_notes ?? '',
              isl.plate_label,
              isl.published ?? 1,
              now,
              isl.island_key,
            ]
          );
        }
      }
      res.json({ ok: true, restored: rawTag, safetyBackup: backupTag });
    } catch {
      res.status(500).json({ error: 'Unable to restore version snapshot.' });
    }
  });

  return router;
}
