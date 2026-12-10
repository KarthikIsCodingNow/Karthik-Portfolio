import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../server/config.js';
import { initDatabase } from '../server/db/database.js';
import {
  isNeonObjectStorageConfigured,
  StorageFolder,
  uploadStoredObject,
} from '../server/utils/objectStorage.js';

interface CertMetadata {
  title: string;
  issuer: string;
  category: string;
  credentialType: string;
  issueDate: string;
  credentialId?: string;
  credentialUrl: string;
  description?: string;
  skills?: string[];
  certificateFile: string;
  previewImage: string;
  featured: boolean;
  visibility: string;
}

interface ProjectMetadata {
  title: string;
  subtitle?: string;
  category: string;
  description: string;
  technologies: string[];
  repositoryUrl: string;
  liveUrl?: string;
  screenshots: string[];
  evaluationMetrics?: string[];
  startDate?: string;
  completionDate?: string;
  featured: boolean;
  status?: string;
  visibility: string;
}

const CERT_ORDER: Record<string, number> = {
  'IBM-Java-Developer': 1,
  'MongoDB-Database-NodeJS': 2,
  'Advanced-Java-Concepts': 3,
  'IBM-AI-Fundamentals': 4,
  'Kaggle-Python': 5,
  'Claude-Academy-Claude-101': 6,
  'Claude-Academy-Claude-Code-101': 7,
  'Claude-Academy-Claude-Platform-101': 8,
  'Claude-Academy-AI-Fluency-Foundations': 9,
  'Claude-Academy-Claude-Cowork': 10,
  'Claude-Academy-Claude-Tag': 11,
};

const PROJECT_SYNC_SPEC: Array<{
  folder: string;
  matchTitles: string[];
  period: string;
  metric: string;
  sortOrder: number;
}> = [
  {
    folder: 'ClaimClarity',
    matchTitles: ['ClaimClarity AI — Vehicle Damage & Evidence Platform'],
    period: 'Nov 2026',
    metric: 'Multi-Task CNN',
    sortOrder: 1,
  },
  {
    folder: 'MailGuard',
    matchTitles: ['MailGuard (TRACE-AI) — Email Forensic Intelligence'],
    period: 'Sep 2026 - Oct 2026',
    metric: 'Raw .eml Pipeline',
    sortOrder: 2,
  },
  {
    folder: 'SecureRegent',
    matchTitles: ['Secure-Regent — Analytics & CRM Simulation'],
    period: 'Sep 2026',
    metric: '5 Core Modules',
    sortOrder: 3,
  },
  {
    folder: 'TV-Hub',
    matchTitles: ['TV-Hub — Retro Desktop TV Controller'],
    period: '2026',
    metric: 'ADB + WebSocket',
    sortOrder: 4,
  },
  {
    folder: 'QuantumTree-TLS',
    matchTitles: ['QuantumTree TLS Simulator', 'QuantumTree TLS Simulator (TLS-V2 / Porta-TLS)'],
    period: 'May 2026 - Aug 2026',
    metric: 'Multi-Frame Fusion',
    sortOrder: 5,
  },
  {
    folder: 'PointCloud-Processing',
    matchTitles: ['3D Point Cloud Processing System'],
    period: 'Aug 2026',
    metric: 'Client-Side PLY',
    sortOrder: 6,
  },
  {
    folder: 'TreeMeasurement',
    matchTitles: ['AI-Based Tree Measurement & Biomass Pipeline'],
    period: 'May 2026 - Jun 2026',
    metric: 'DBH + Biomass',
    sortOrder: 7,
  },
  {
    folder: 'ForestEcology-Platform',
    matchTitles: ['Forest Ecology Management Platform'],
    period: 'Apr 2026 - May 2026',
    metric: 'Full-Stack Auth',
    sortOrder: 8,
  },
  {
    folder: 'Karthik-Portfolio',
    matchTitles: ['Karthikeya Ganugula Portfolio (Dual V1 / V2 Platform)'],
    period: 'Nov 2026 - Dec 2026',
    metric: 'Dual V1/V2 + Neon',
    sortOrder: 9,
  },
];

function formatDateLabel(isoOrRaw: string): string {
  if (!isoOrRaw) return '';
  const m = isoOrRaw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoOrRaw;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = Number(m[2]) - 1;
  return `${months[monthIdx] ?? m[2]} ${Number(m[3])}, ${m[1]}`;
}

function mimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  throw new Error(`Unsupported file extension: ${ext}`);
}

async function uploadAssetIfNeeded(
  db: Awaited<ReturnType<typeof initDatabase>>,
  folder: StorageFolder,
  localFilePath: string,
  existingName: string | null,
  existingSize: number | null
): Promise<{ fileName: string; fileMime: string; fileSize: number }> {
  const buf = fs.readFileSync(localFilePath);
  const fileMime = mimeFromExt(localFilePath);
  const fileSize = buf.length;

  if (existingName && existingSize === fileSize) {
    return { fileName: existingName, fileMime, fileSize };
  }

  const ext = path.extname(localFilePath).toLowerCase();
  const safeFileName = `${crypto.randomUUID()}${ext}`;
  const usedS3 = isNeonObjectStorageConfigured();
  if (usedS3) {
    await uploadStoredObject(folder, safeFileName, buf, fileMime);
  }
  if (!usedS3) {
    await db.execute(
      `INSERT INTO uploaded_assets (file_name, category, file_mime, file_size, data, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [safeFileName, folder, fileMime, fileSize, buf, new Date().toISOString()]
    );
  }
  return { fileName: safeFileName, fileMime, fileSize };
}

async function main() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }

  const dataRoot = path.resolve(
    process.env.PORTFOLIO_DATA_DIR || path.resolve(process.cwd(), '../../image-elements')
  );
  if (!fs.existsSync(dataRoot)) {
    throw new Error(`Data directory not found: ${dataRoot}`);
  }

  const config = loadConfig();
  const db = await initDatabase({
    databaseUrl: config.databaseUrl,
    databasePath: config.databasePath,
    uploadDir: config.uploadDir,
  });

  try {
    const owner = await db.queryOne<{ id: number }>(
      "SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1"
    );
    const ownerId = owner?.id ?? 1;
    const s3Enabled = isNeonObjectStorageConfigured();
    console.log(`[sync] Dialect=${db.dialect} S3=${s3Enabled} Owner=${ownerId} Root=${dataRoot}`);

    // 1. Sync certificates
    const certsDir = path.join(dataRoot, 'certificates');
    const certFolders = fs
      .readdirSync(certsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'claude' && d.name !== 'Other-Certificates')
      .map((d) => d.name)
      .sort((a, b) => (CERT_ORDER[a] ?? 99) - (CERT_ORDER[b] ?? 99));

    for (const folder of certFolders) {
      const folderPath = path.join(certsDir, folder);
      const metaPath = path.join(folderPath, 'metadata.json');
      if (!fs.existsSync(metaPath)) continue;

      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as CertMetadata;
      const pdfPath = path.join(folderPath, meta.certificateFile);
      const previewPath = path.join(folderPath, meta.previewImage);
      const kind = meta.credentialType === 'badge' ? 'badge' : 'certificate';
      const issuedDate = formatDateLabel(meta.issueDate);
      const skills = (meta.skills ?? []).join(', ');
      const sortOrder = CERT_ORDER[folder] ?? 99;

      // Match existing record by credential_id, title, or legacy MongoDB title
      const existing = await db.queryOne<{
        id: number;
        file_name: string | null;
        file_size: number | null;
        logo_name: string | null;
        logo_size: number | null;
      }>(
        `SELECT id, file_name, file_size, logo_name, logo_size
         FROM certificates
         WHERE owner_id = ?
           AND (
             title = ?
             OR (credential_id <> '' AND credential_id = ?)
             OR (? = 'MongoDB Certified Associate Developer' AND title = 'MongoDB Database & Node.js Integration')
           )
         LIMIT 1`,
        [ownerId, meta.title, meta.credentialId ?? '', meta.title]
      );

      const uploadedPdf = fs.existsSync(pdfPath)
        ? await uploadAssetIfNeeded(
            db,
            'certificates',
            pdfPath,
            existing?.file_name ?? null,
            existing?.file_size ?? null
          )
        : null;

      const uploadedPreview = fs.existsSync(previewPath)
        ? await uploadAssetIfNeeded(
            db,
            'logos',
            previewPath,
            existing?.logo_name ?? null,
            existing?.logo_size ?? null
          )
        : null;

      if (existing) {
        await db.execute(
          `UPDATE certificates
           SET title = ?, kind = ?, issuer = ?, issued_date = ?,
               credential_id = ?, credential_url = ?, description = ?, skills = ?,
               file_name = ?, file_mime = ?, file_size = ?,
               logo_name = ?, logo_mime = ?, logo_size = ?, sort_order = ?
           WHERE id = ?`,
          [
            meta.title,
            kind,
            meta.issuer,
            issuedDate,
            meta.credentialId ?? '',
            meta.credentialUrl ?? '',
            meta.description ?? '',
            skills,
            uploadedPdf?.fileName ?? existing.file_name,
            uploadedPdf?.fileMime ?? null,
            uploadedPdf?.fileSize ?? existing.file_size,
            uploadedPreview?.fileName ?? existing.logo_name,
            uploadedPreview?.fileMime ?? null,
            uploadedPreview?.fileSize ?? existing.logo_size,
            sortOrder,
            existing.id,
          ]
        );
        console.log(`[cert:updated] #${existing.id} ${meta.title}`);
      } else {
        const newId = await db.insertReturningId(
          `INSERT INTO certificates (
            owner_id, title, kind, issuer, issued_date,
            credential_id, credential_url, description, skills,
            file_name, file_mime, file_size,
            logo_name, logo_mime, logo_size, sort_order, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ownerId,
            meta.title,
            kind,
            meta.issuer,
            issuedDate,
            meta.credentialId ?? '',
            meta.credentialUrl ?? '',
            meta.description ?? '',
            skills,
            uploadedPdf?.fileName ?? null,
            uploadedPdf?.fileMime ?? null,
            uploadedPdf?.fileSize ?? null,
            uploadedPreview?.fileName ?? null,
            uploadedPreview?.fileMime ?? null,
            uploadedPreview?.fileSize ?? null,
            sortOrder,
            new Date().toISOString(),
          ]
        );
        console.log(`[cert:inserted] #${newId} ${meta.title}`);
      }
    }

    // 2. Sync projects
    const projectsDir = path.join(dataRoot, 'projects');
    for (const spec of PROJECT_SYNC_SPEC) {
      const folderPath = path.join(projectsDir, spec.folder);
      const metaPath = path.join(folderPath, 'metadata.json');
      if (!fs.existsSync(metaPath)) continue;

      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as ProjectMetadata;
      const firstShotRel = meta.screenshots?.[0];
      const shotPath = firstShotRel ? path.join(folderPath, firstShotRel) : '';
      const stack = (meta.technologies ?? []).join(', ');

      let existing: {
        id: number;
        image_name: string | null;
        image_size: number | null;
      } | null = null;

      for (const candidate of spec.matchTitles) {
        existing = await db.queryOne(
          `SELECT id, image_name, image_size FROM projects WHERE owner_id = ? AND title = ? LIMIT 1`,
          [ownerId, candidate]
        );
        if (existing) break;
      }

      const uploadedShot =
        shotPath && fs.existsSync(shotPath)
          ? await uploadAssetIfNeeded(
              db,
              'projects',
              shotPath,
              existing?.image_name ?? null,
              existing?.image_size ?? null
            )
          : null;

      if (existing) {
        await db.execute(
          `UPDATE projects
           SET title = ?, period = ?, category = ?, summary = ?, stack = ?, metric = ?, repo_url = ?,
               image_name = ?, image_mime = ?, image_size = ?, sort_order = ?
           WHERE id = ?`,
          [
            meta.title,
            spec.period,
            meta.category,
            meta.description,
            stack,
            spec.metric,
            meta.repositoryUrl ?? '',
            uploadedShot?.fileName ?? existing.image_name,
            uploadedShot?.fileMime ?? null,
            uploadedShot?.fileSize ?? existing.image_size,
            spec.sortOrder,
            existing.id,
          ]
        );
        console.log(`[proj:updated] #${existing.id} ${meta.title}`);
      } else {
        const newId = await db.insertReturningId(
          `INSERT INTO projects (
            owner_id, title, period, category, summary, stack, metric, repo_url,
            image_name, image_mime, image_size, sort_order, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ownerId,
            meta.title,
            spec.period,
            meta.category,
            meta.description,
            stack,
            spec.metric,
            meta.repositoryUrl ?? '',
            uploadedShot?.fileName ?? null,
            uploadedShot?.fileMime ?? null,
            uploadedShot?.fileSize ?? null,
            spec.sortOrder,
            new Date().toISOString(),
          ]
        );
        console.log(`[proj:inserted] #${newId} ${meta.title}`);
      }
    }

    // Keep row #8 ('Local Web Application Deployment & Infrastructure') at sort_order 10 if present
    await db.execute(
      `UPDATE projects SET sort_order = 10 WHERE owner_id = ? AND title = 'Local Web Application Deployment & Infrastructure'`,
      [ownerId]
    );

    // 3. Sync Experience & Academics site assets into Neon Object Storage + site_customization (v2)
    async function uploadSiteAsset(localPath: string, existingUrl?: string): Promise<string> {
      if (!fs.existsSync(localPath)) return existingUrl || '';
      const buf = fs.readFileSync(localPath);
      const fileMime = mimeFromExt(localPath);
      const fileSize = buf.length;
      if (existingUrl && existingUrl.startsWith('/media/site/')) {
        const existingName = existingUrl.replace('/media/site/', '');
        const existingRow = await db.queryOne<{ file_size: number }>(
          "SELECT file_size FROM uploaded_assets WHERE file_name = ? AND category = 'site' LIMIT 1",
          [existingName]
        );
        if (existingRow && Number(existingRow.file_size) === fileSize) {
          return existingUrl;
        }
      }
      const ext = path.extname(localPath).toLowerCase();
      const safeFileName = `${crypto.randomUUID()}${ext}`;
      const usedS3 = isNeonObjectStorageConfigured();
      if (usedS3) {
        await uploadStoredObject('site', safeFileName, buf, fileMime);
      }
      await db.execute(
        `INSERT INTO uploaded_assets (file_name, category, file_mime, file_size, data, created_at)
         VALUES (?, 'site', ?, ?, ?, ?)`,
        [safeFileName, fileMime, fileSize, usedS3 ? Buffer.alloc(0) : buf, new Date().toISOString()]
      );
      return `/media/site/${safeFileName}`;
    }

    const customV2Row = await db.queryOne<{ id: number; config_json: string }>(
      "SELECT id, config_json FROM site_customization WHERE owner_id = ? AND version = 'v2' ORDER BY id ASC LIMIT 1",
      [ownerId]
    );
    if (customV2Row) {
      const cfg = JSON.parse(customV2Row.config_json) as { assets?: Record<string, unknown> };
      const assets = (cfg.assets ??= {});
      assets.experienceImageUrl = await uploadSiteAsset(
        path.join(dataRoot, 'experience', 'forestecology.png'),
        assets.experienceImageUrl as string | undefined
      );
      assets.srmLogoUrl = await uploadSiteAsset(
        path.join(dataRoot, 'academics', 'srm-university-logo-1.png'),
        assets.srmLogoUrl as string | undefined
      );
      assets.interLogoUrl = await uploadSiteAsset(
        path.join(dataRoot, 'academics', 'sr-junior college.webp'),
        assets.interLogoUrl as string | undefined
      );
      assets.schoolLogoUrl = await uploadSiteAsset(
        path.join(dataRoot, 'academics', 'nri-indian-springs.png'),
        assets.schoolLogoUrl as string | undefined
      );
      const prevSem = (assets.semesterLogoUrls as Record<string, string> | undefined) ?? {};
      const nextSem: Record<string, string> = {};
      for (let i = 1; i <= 8; i++) {
        const semPath = path.join(dataRoot, 'academics', 'semesterlogos', `${i}.png`);
        if (fs.existsSync(semPath)) {
          nextSem[String(i)] = await uploadSiteAsset(semPath, prevSem[String(i)]);
        }
      }
      assets.semesterLogoUrls = nextSem;
      await db.execute(
        'UPDATE site_customization SET config_json = ?, updated_at = ? WHERE id = ?',
        [JSON.stringify(cfg), new Date().toISOString(), customV2Row.id]
      );
      console.log('[site_customization:v2] synced experience + academics assets.');
    }
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
