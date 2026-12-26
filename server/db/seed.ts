import { DbClient } from './client.js';
import { hashPassword } from '../utils/crypto.js';
import { strongPasswordSchema } from '../utils/validation.js';
import { DEFAULT_CUSTOMIZATION } from '../utils/customization.js';
import { DEFAULT_SITE_CUSTOMIZATION_V2 } from '../utils/customizationV2.js';
import { ensureBackfillV341 } from './backfillV341.js';
import { logInfo } from '../logger.js';

export async function ensureInitialAdminFromEnv(db: DbClient): Promise<number> {
  const existing = await db.queryOne<{ id: number }>(
    "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
  );
  if (existing) {
    return existing.id;
  }

  const adminEmail = (
    process.env.ADMIN_EMAIL || 'karthikeyaganugula07@gmail.com'
  )
    .trim()
    .toLowerCase();
  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;

  if (initialPassword) {
    const parsed = strongPasswordSchema.safeParse(initialPassword);
    if (!parsed.success) {
      throw new Error(
        `ADMIN_INITIAL_PASSWORD does not meet password policy: ${parsed.error.issues[0]?.message}`
      );
    }
    const passwordHash = hashPassword(parsed.data);
    const id = await db.insertReturningId(
      "INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')",
      [adminEmail, passwordHash]
    );
    logInfo('admin_bootstrapped_from_env');
    return id;
  }

  return 1;
}

export async function seedPortfolioIfEmpty(
  db: DbClient,
  ownerId = 1
): Promise<void> {
  const profileCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM portfolio_profile'
  );

  if (Number(profileCount?.count || 0) === 0) {
    await db.execute(
      `INSERT INTO portfolio_profile (
        owner_id, full_name, email, phone, location,
        degree, institution, graduation_year,
        current_cgpa, cgpa_scale, current_semester,
        availability_status, objective
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ownerId,
        'Karthikeya Ganugula',
        'karthikeyaganugula07@gmail.com',
        '+91 9281461306',
        'Vijayawada',
        'B.Tech, Computer Science & Engineering',
        'SRM University AP',
        '2024 - 2028',
        null,
        10,
        'Undergraduate (2024–2028)',
        'Seeking Software, AI/ML & Computer Vision Internships',
        'A driven CS undergraduate seeking hands-on engineering internships to build real systems across computer vision, security telemetry, and full-stack web engineering.',
      ]
    );
  }

  const certCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM certificates'
  );

  if (Number(certCount?.count || 0) === 0) {
    const insertSql = `INSERT INTO certificates (
      owner_id, title, kind, issuer, issued_date,
      credential_id, credential_url, description, skills
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    await db.execute(insertSql, [
      ownerId,
      'Advanced Java Concepts',
      'certificate',
      'Edureka (Coursera)',
      'Nov 2026',
      '',
      '',
      'Completed the Advanced Java Concepts online course authorized by Edureka and offered through Coursera, strengthening core and advanced Java development skills.',
      'Java, Concurrency, Collections, OOP',
    ]);

    await db.execute(insertSql, [
      ownerId,
      'IBM Java Developer Professional Certificate',
      'certificate',
      'IBM (Virtual)',
      'Nov 2026',
      '',
      '',
      'Completed 14-course professional sequence covering Java OOP, Spring Framework, HTML/CSS/JS, Git & GitHub, SQL/Databases, Cloud, Docker, Microservices, DevOps, Agile, Design Patterns, Testing, and a capstone project.',
      'Java, Spring, Docker, Microservices, DevOps, Agile',
    ]);

    await db.execute(insertSql, [
      ownerId,
      'MongoDB Database & Node.js Integration',
      'certificate',
      'MongoDB University',
      'Apr 2026',
      '',
      '',
      'Database basics, CRUD operations, query optimization, and performance handling using Node.js and Express Server.',
      'MongoDB, CRUD, Query Optimization, Node.js, Express',
    ]);
  }

  const projectCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM projects'
  );

  if (Number(projectCount?.count || 0) === 0) {
    const insertProjSql = `INSERT INTO projects (
      owner_id, title, period, category, summary, stack, metric, repo_url, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const initialProjects = [
      [
        'ClaimClarity AI — Vehicle Damage & Evidence Platform',
        'Nov 2026',
        'Computer Vision',
        'AI-powered computer vision platform for vehicle damage assessment and insurance evidence analysis featuring ClaimDCE-Net (multi-task CNN), low-light enhancement, SHA-256 image integrity verification, and a Chromium capture extension.',
        'PyTorch, Flask, OpenCV, SHA-256, Chromium Extension',
        'Multi-Task CNN',
        '',
        1,
      ],
      [
        'MailGuard (TRACE-AI) — Email Forensic Intelligence',
        'Sep 2026 - Oct 2026',
        'Cybersecurity',
        'End-to-end forensic email analysis pipeline ingesting raw .eml files and message text to detect spear-phishing and domain spoofing via network telemetry and multi-source threat correlation.',
        'Python, Digital Forensics, ML, Network Telemetry',
        'Raw .eml Pipeline',
        '',
        2,
      ],
      [
        'Secure-Regent — Analytics & CRM Simulation',
        'Sep 2026',
        'Full-Stack / UI',
        'Interactive five-module CRM and business analytics dashboard covering Lead Analytics, Quotations, Deals & Revenue, Orders & Collections, and Executive Overview with CSV export and drill-down views.',
        'React, TypeScript, Tailwind CSS, Apache ECharts, Zustand, Vitest',
        '5 Core Modules',
        '',
        3,
      ],
      [
        '3D Point Cloud Processing System',
        'Aug 2026',
        'Spatial Computing',
        'Client-side spatial toolkit for parsing PLY point-cloud files, downsampling 3D geometry, extracting breast-height slices, and estimating tree DBH directly in the browser.',
        'JavaScript, PLY Parser, 3D Geometry, Web Visualization',
        'Client-Side PLY',
        '',
        4,
      ],
      [
        'QuantumTree TLS Simulator',
        'May 2026 - Aug 2026',
        'Sensor Telemetry',
        'Browser-based terrestrial laser scanning and tree measurement simulator uniting clinometer mathematics, camera telemetry, DBH estimation, biomass modeling, and interactive 3D point-cloud visualization.',
        'JavaScript, TensorFlow.js, Sensor APIs, Camera Telemetry',
        'Multi-Frame Fusion',
        '',
        5,
      ],
      [
        'AI-Based Tree Measurement & Biomass Pipeline',
        'May 2026 - Jun 2026',
        'Computer Vision',
        'Mobile camera computer-vision pipeline for detecting trunks and estimating tree height, diameter, and above-ground biomass with calibration, error estimation, and species-based models.',
        'TensorFlow.js, Computer Vision, Sensor Fusion',
        'DBH + Biomass',
        '',
        6,
      ],
      [
        'Forest Ecology Management Platform',
        'Apr 2026 - May 2026',
        'Full-Stack Web',
        'Full-stack forestry research platform with administrative interfaces, authentication, database integration, Cloudinary media uploads, and collaborator management.',
        'Next.js, Supabase, Cloudinary, Vercel',
        'Full-Stack Auth',
        '',
        7,
      ],
      [
        'Local Web Application Deployment & Infrastructure',
        'Jan 2026 - Apr 2026',
        'DevOps / Tooling',
        'Managed versioning, local build environments, dependency resolution, and deployment pipelines across Vite, npm, Vercel, and Supabase.',
        'Git, GitHub, Vite, npm, Vercel, Supabase',
        'CI/Build Ops',
        '',
        8,
      ],
    ];

    for (const row of initialProjects) {
      await db.execute(insertProjSql, [
        ownerId,
        row[0],
        row[1],
        row[2],
        row[3],
        row[4],
        row[5],
        row[6],
        row[7],
      ]);
    }
  }

  const customV1Count = await db.queryOne<{ count: number | string }>(
    "SELECT COUNT(*) AS count FROM site_customization WHERE version = 'v1'"
  );

  if (Number(customV1Count?.count || 0) === 0) {
    await db.execute(
      "INSERT INTO site_customization (owner_id, version, config_json) VALUES (?, 'v1', ?)",
      [ownerId, JSON.stringify(DEFAULT_CUSTOMIZATION)]
    );
  }

  const customV2Count = await db.queryOne<{ count: number | string }>(
    "SELECT COUNT(*) AS count FROM site_customization WHERE version = 'v2'"
  );

  if (Number(customV2Count?.count || 0) === 0) {
    await db.execute(
      "INSERT INTO site_customization (owner_id, version, config_json) VALUES (?, 'v2', ?)",
      [ownerId, JSON.stringify(DEFAULT_SITE_CUSTOMIZATION_V2)]
    );
  }

  const settingsCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM site_settings WHERE id = 1'
  );

  if (Number(settingsCount?.count || 0) === 0) {
    await db.execute(
      "INSERT INTO site_settings (id, active_version) VALUES (1, 'v1')"
    );
  }

  await ensureBackfillV341(db, ownerId);
}
