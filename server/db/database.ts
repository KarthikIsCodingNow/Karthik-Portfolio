import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { DbClient, PostgresDbClient, SqliteDbClient } from './client.js';

export interface InitDatabaseOptions {
  databaseUrl?: string;
  databasePath: string;
  uploadDir: string;
}

export async function initDatabase(
  options: InitDatabaseOptions | string,
  legacyUploadDir?: string
): Promise<DbClient> {
  const opts: InitDatabaseOptions =
    typeof options === 'string'
      ? {
          databasePath: options,
          uploadDir: legacyUploadDir || './storage/uploads',
        }
      : options;

  if (opts.databaseUrl) {
    const pool = new pg.Pool({
      connectionString: opts.databaseUrl,
      max: 12,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 10000,
      ssl:
        opts.databaseUrl.includes('localhost') ||
        opts.databaseUrl.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: true },
    });
    const client = new PostgresDbClient(pool);
    try {
      await initPostgresSchema(client);
      return client;
    } catch (err) {
      if (!process.env.VERCEL && !process.env.VERCEL_ENV) {
        await client.close().catch(() => {});
        console.warn(
          '[db] Neon/PostgreSQL unreachable locally, falling back to SQLite:',
          err instanceof Error ? err.message : err
        );
      } else {
        throw err;
      }
    }
  }

  const dbDir = path.dirname(opts.databasePath);
  fs.mkdirSync(dbDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(opts.uploadDir, { recursive: true, mode: 0o700 });

  const sqlite = new DatabaseSync(opts.databasePath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');

  const client = new SqliteDbClient(sqlite);
  await initSqliteSchema(client);
  return client;
}

async function initSqliteSchema(db: DbClient): Promise<void> {
  await db.execRaw(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      totp_secret TEXT NULL,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS portfolio_profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      location TEXT NOT NULL,
      degree TEXT NOT NULL,
      institution TEXT NOT NULL,
      graduation_year TEXT NOT NULL,
      current_cgpa REAL NULL,
      cgpa_scale REAL NOT NULL DEFAULT 10,
      current_semester TEXT NOT NULL,
      availability_status TEXT NOT NULL,
      objective TEXT NOT NULL,
      inter_institution TEXT NOT NULL DEFAULT 'Sr Junior College',
      inter_board TEXT NOT NULL DEFAULT 'Senior Secondary (XII) · BIEAP',
      inter_stream TEXT NOT NULL DEFAULT 'Science',
      inter_score TEXT NOT NULL DEFAULT '94.90%',
      inter_year TEXT NOT NULL DEFAULT '2024',
      school_institution TEXT NOT NULL DEFAULT 'Nri''s Indian Springs',
      school_board TEXT NOT NULL DEFAULT 'Secondary (X) · BSEAP',
      school_score TEXT NOT NULL DEFAULT '95.83%',
      school_year TEXT NOT NULL DEFAULT '2022',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cgpa_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      semester_label TEXT NOT NULL,
      sgpa REAL NOT NULL,
      cgpa REAL NOT NULL,
      credits INTEGER NULL,
      recorded_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('certificate', 'badge')),
      issuer TEXT NOT NULL,
      issued_date TEXT NOT NULL,
      credential_id TEXT NOT NULL DEFAULT '',
      credential_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '',
      file_name TEXT NULL,
      file_mime TEXT NULL,
      file_size INTEGER NULL,
      logo_name TEXT NULL,
      logo_mime TEXT NULL,
      logo_size INTEGER NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS certificate_files (
      file_name TEXT PRIMARY KEY,
      file_mime TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS uploaded_assets (
      file_name TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      file_mime TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      period TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      stack TEXT NOT NULL,
      metric TEXT NOT NULL,
      repo_url TEXT NOT NULL DEFAULT '',
      image_name TEXT NULL,
      image_mime TEXT NULL,
      image_size INTEGER NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NULL,
      before_json TEXT NULL,
      after_json TEXT NULL,
      prev_hash TEXT NULL,
      entry_hash TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_customization (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      version TEXT NOT NULL DEFAULT 'v1' CHECK(version IN ('v1', 'v2')),
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      active_version TEXT NOT NULL DEFAULT 'v1' CHECK(active_version IN ('v1', 'v2', 'v3')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO site_settings (id, active_version) VALUES (1, 'v1');

    CREATE TABLE IF NOT EXISTS resume_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      version_label TEXT NOT NULL,
      created_date_label TEXT NOT NULL,
      latex_source TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      role TEXT NOT NULL,
      organization TEXT NOT NULL,
      period TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS skills_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'systems',
      proficiency TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      issuer TEXT NOT NULL DEFAULT '',
      achieved_date TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      metric TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS island_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL DEFAULT 1,
      island_key TEXT NOT NULL UNIQUE,
      island_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      overview_summary TEXT NOT NULL DEFAULT '',
      detail_notes TEXT NOT NULL DEFAULT '',
      plate_label TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const MIGRATIONS: Array<{ table: string; col: string; sql: string }> = [
    { table: 'users', col: 'totp_secret', sql: 'ALTER TABLE users ADD COLUMN totp_secret TEXT NULL' },
    { table: 'users', col: 'totp_enabled', sql: 'ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0' },
    { table: 'audit_logs', col: 'before_json', sql: 'ALTER TABLE audit_logs ADD COLUMN before_json TEXT NULL' },
    { table: 'audit_logs', col: 'after_json', sql: 'ALTER TABLE audit_logs ADD COLUMN after_json TEXT NULL' },
    { table: 'audit_logs', col: 'prev_hash', sql: 'ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT NULL' },
    { table: 'audit_logs', col: 'entry_hash', sql: 'ALTER TABLE audit_logs ADD COLUMN entry_hash TEXT NULL' },
    { table: 'portfolio_profile', col: 'inter_institution', sql: "ALTER TABLE portfolio_profile ADD COLUMN inter_institution TEXT NOT NULL DEFAULT 'Sr Junior College'" },
    { table: 'portfolio_profile', col: 'inter_board', sql: "ALTER TABLE portfolio_profile ADD COLUMN inter_board TEXT NOT NULL DEFAULT 'Senior Secondary (XII) · BIEAP'" },
    { table: 'portfolio_profile', col: 'inter_stream', sql: "ALTER TABLE portfolio_profile ADD COLUMN inter_stream TEXT NOT NULL DEFAULT 'Science'" },
    { table: 'portfolio_profile', col: 'inter_score', sql: "ALTER TABLE portfolio_profile ADD COLUMN inter_score TEXT NOT NULL DEFAULT '94.90%'" },
    { table: 'portfolio_profile', col: 'inter_year', sql: "ALTER TABLE portfolio_profile ADD COLUMN inter_year TEXT NOT NULL DEFAULT '2024'" },
    { table: 'portfolio_profile', col: 'school_institution', sql: "ALTER TABLE portfolio_profile ADD COLUMN school_institution TEXT NOT NULL DEFAULT 'Nri''s Indian Springs'" },
    { table: 'portfolio_profile', col: 'school_board', sql: "ALTER TABLE portfolio_profile ADD COLUMN school_board TEXT NOT NULL DEFAULT 'Secondary (X) · BSEAP'" },
    { table: 'portfolio_profile', col: 'school_score', sql: "ALTER TABLE portfolio_profile ADD COLUMN school_score TEXT NOT NULL DEFAULT '95.83%'" },
    { table: 'portfolio_profile', col: 'school_year', sql: "ALTER TABLE portfolio_profile ADD COLUMN school_year TEXT NOT NULL DEFAULT '2022'" },
    { table: 'certificates', col: 'logo_name', sql: 'ALTER TABLE certificates ADD COLUMN logo_name TEXT NULL' },
    { table: 'certificates', col: 'logo_mime', sql: 'ALTER TABLE certificates ADD COLUMN logo_mime TEXT NULL' },
    { table: 'certificates', col: 'logo_size', sql: 'ALTER TABLE certificates ADD COLUMN logo_size INTEGER NULL' },
    { table: 'certificates', col: 'sort_order', sql: 'ALTER TABLE certificates ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0' },
    { table: 'cgpa_history', col: 'sort_order', sql: 'ALTER TABLE cgpa_history ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0' },
    { table: 'projects', col: 'image_name', sql: 'ALTER TABLE projects ADD COLUMN image_name TEXT NULL' },
    { table: 'projects', col: 'image_mime', sql: 'ALTER TABLE projects ADD COLUMN image_mime TEXT NULL' },
    { table: 'projects', col: 'image_size', sql: 'ALTER TABLE projects ADD COLUMN image_size INTEGER NULL' },
    { table: 'resume_snapshots', col: 'is_public', sql: 'ALTER TABLE resume_snapshots ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0' },
    { table: 'site_customization', col: 'version', sql: "ALTER TABLE site_customization ADD COLUMN version TEXT NOT NULL DEFAULT 'v1'" },
    { table: 'certificates', col: 'published', sql: 'ALTER TABLE certificates ADD COLUMN published INTEGER NOT NULL DEFAULT 1' },
    { table: 'certificates', col: 'featured', sql: 'ALTER TABLE certificates ADD COLUMN featured INTEGER NOT NULL DEFAULT 0' },
    { table: 'certificates', col: 'metadata_json', sql: 'ALTER TABLE certificates ADD COLUMN metadata_json TEXT NULL' },
    { table: 'projects', col: 'published', sql: 'ALTER TABLE projects ADD COLUMN published INTEGER NOT NULL DEFAULT 1' },
    { table: 'projects', col: 'featured', sql: 'ALTER TABLE projects ADD COLUMN featured INTEGER NOT NULL DEFAULT 0' },
    { table: 'projects', col: 'metadata_json', sql: 'ALTER TABLE projects ADD COLUMN metadata_json TEXT NULL' },
    { table: 'cgpa_history', col: 'published', sql: 'ALTER TABLE cgpa_history ADD COLUMN published INTEGER NOT NULL DEFAULT 1' },
    { table: 'cgpa_history', col: 'metadata_json', sql: 'ALTER TABLE cgpa_history ADD COLUMN metadata_json TEXT NULL' },
    { table: 'experiences', col: 'featured', sql: 'ALTER TABLE experiences ADD COLUMN featured INTEGER NOT NULL DEFAULT 0' },
    { table: 'skills_entries', col: 'featured', sql: 'ALTER TABLE skills_entries ADD COLUMN featured INTEGER NOT NULL DEFAULT 0' },
    { table: 'achievements', col: 'featured', sql: 'ALTER TABLE achievements ADD COLUMN featured INTEGER NOT NULL DEFAULT 0' },
  ];

  const PRAGMA_BY_TABLE: Record<string, string> = {
    users: 'PRAGMA table_info(users)',
    audit_logs: 'PRAGMA table_info(audit_logs)',
    portfolio_profile: 'PRAGMA table_info(portfolio_profile)',
    cgpa_history: 'PRAGMA table_info(cgpa_history)',
    certificates: 'PRAGMA table_info(certificates)',
    projects: 'PRAGMA table_info(projects)',
    resume_snapshots: 'PRAGMA table_info(resume_snapshots)',
    site_customization: 'PRAGMA table_info(site_customization)',
    experiences: 'PRAGMA table_info(experiences)',
    skills_entries: 'PRAGMA table_info(skills_entries)',
    achievements: 'PRAGMA table_info(achievements)',
  };

  const tableColsCache = new Map<string, Set<string>>();
  for (const m of MIGRATIONS) {
    let cols = tableColsCache.get(m.table);
    if (!cols) {
      const pragmaSql = PRAGMA_BY_TABLE[m.table];
      const rows = await db.queryAll<{ name: string }>(pragmaSql);
      cols = new Set(rows.map((r) => r.name));
      tableColsCache.set(m.table, cols);
    }
    if (!cols.has(m.col)) {
      await db.execRaw(m.sql);
    }
  }

  const settingsTableMeta = await db.queryOne<{ sql: string }>(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'site_settings' LIMIT 1"
  );
  if (settingsTableMeta?.sql && !settingsTableMeta.sql.includes("'v3'")) {
    await db.execRaw(`
      CREATE TABLE IF NOT EXISTS site_settings_next (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        active_version TEXT NOT NULL DEFAULT 'v1' CHECK(active_version IN ('v1', 'v2', 'v3')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT OR REPLACE INTO site_settings_next (id, active_version, updated_at)
      SELECT id, active_version, updated_at FROM site_settings;
      DROP TABLE site_settings;
      ALTER TABLE site_settings_next RENAME TO site_settings;
    `);
  }
}

async function initPostgresSchema(db: DbClient): Promise<void> {
  // Fast read-only probe so concurrent Vercel serverless cold starts avoid PostgreSQL DDL lock contention
  try {
    await db.queryOne(
      'SELECT c.metadata_json, s.active_version, i.island_key FROM certificates c, site_settings s, island_sections i LIMIT 1',
      []
    );
    return;
  } catch {
    // First-time bootstrap or pending migration -> run schema setup below
  }

  await db.execRaw(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      totp_secret TEXT NULL,
      totp_enabled INTEGER NOT NULL DEFAULT 0,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS portfolio_profile (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      location TEXT NOT NULL,
      degree TEXT NOT NULL,
      institution TEXT NOT NULL,
      graduation_year TEXT NOT NULL,
      current_cgpa DOUBLE PRECISION NULL,
      cgpa_scale DOUBLE PRECISION NOT NULL DEFAULT 10,
      current_semester TEXT NOT NULL,
      availability_status TEXT NOT NULL,
      objective TEXT NOT NULL,
      inter_institution TEXT NOT NULL DEFAULT 'Sr Junior College',
      inter_board TEXT NOT NULL DEFAULT 'Senior Secondary (XII) · BIEAP',
      inter_stream TEXT NOT NULL DEFAULT 'Science',
      inter_score TEXT NOT NULL DEFAULT '94.90%',
      inter_year TEXT NOT NULL DEFAULT '2024',
      school_institution TEXT NOT NULL DEFAULT 'Nri''s Indian Springs',
      school_board TEXT NOT NULL DEFAULT 'Secondary (X) · BSEAP',
      school_score TEXT NOT NULL DEFAULT '95.83%',
      school_year TEXT NOT NULL DEFAULT '2022',
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS cgpa_history (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      semester_label TEXT NOT NULL,
      sgpa DOUBLE PRECISION NOT NULL,
      cgpa DOUBLE PRECISION NOT NULL,
      credits INTEGER NULL,
      recorded_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('certificate', 'badge')),
      issuer TEXT NOT NULL,
      issued_date TEXT NOT NULL,
      credential_id TEXT NOT NULL DEFAULT '',
      credential_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '',
      file_name TEXT NULL,
      file_mime TEXT NULL,
      file_size INTEGER NULL,
      logo_name TEXT NULL,
      logo_mime TEXT NULL,
      logo_size INTEGER NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS certificate_files (
      file_name TEXT PRIMARY KEY,
      file_mime TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      data BYTEA NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS uploaded_assets (
      file_name TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      file_mime TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      data BYTEA NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      period TEXT NOT NULL,
      category TEXT NOT NULL,
      summary TEXT NOT NULL,
      stack TEXT NOT NULL,
      metric TEXT NOT NULL,
      repo_url TEXT NOT NULL DEFAULT '',
      image_name TEXT NULL,
      image_mime TEXT NULL,
      image_size INTEGER NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      user_id INTEGER NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NULL,
      before_json TEXT NULL,
      after_json TEXT NULL,
      prev_hash TEXT NULL,
      entry_hash TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS site_customization (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      version TEXT NOT NULL DEFAULT 'v1' CHECK(version IN ('v1', 'v2')),
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      active_version TEXT NOT NULL DEFAULT 'v1' CHECK(active_version IN ('v1', 'v2', 'v3')),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    INSERT INTO site_settings (id, active_version)
    VALUES (1, 'v1')
    ON CONFLICT (id) DO NOTHING;

    CREATE TABLE IF NOT EXISTS resume_snapshots (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      version_label TEXT NOT NULL,
      created_date_label TEXT NOT NULL,
      latex_source TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS experiences (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      role TEXT NOT NULL,
      organization TEXT NOT NULL,
      period TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS skills_entries (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'systems',
      proficiency TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      issuer TEXT NOT NULL DEFAULT '',
      achieved_date TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      metric TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    CREATE TABLE IF NOT EXISTS island_sections (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      owner_id INTEGER NOT NULL DEFAULT 1,
      island_key TEXT NOT NULL UNIQUE,
      island_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      overview_summary TEXT NOT NULL DEFAULT '',
      detail_notes TEXT NOT NULL DEFAULT '',
      plate_label TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NULL,
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::TEXT)
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS before_json TEXT NULL;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS after_json TEXT NULL;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS prev_hash TEXT NULL;
    ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entry_hash TEXT NULL;
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS inter_institution TEXT NOT NULL DEFAULT 'Sr Junior College';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS inter_board TEXT NOT NULL DEFAULT 'Senior Secondary (XII) · BIEAP';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS inter_stream TEXT NOT NULL DEFAULT 'Science';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS inter_score TEXT NOT NULL DEFAULT '94.90%';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS inter_year TEXT NOT NULL DEFAULT '2024';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS school_institution TEXT NOT NULL DEFAULT 'Nri''s Indian Springs';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS school_board TEXT NOT NULL DEFAULT 'Secondary (X) · BSEAP';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS school_score TEXT NOT NULL DEFAULT '95.83%';
    ALTER TABLE portfolio_profile ADD COLUMN IF NOT EXISTS school_year TEXT NOT NULL DEFAULT '2022';
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS logo_name TEXT NULL;
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS logo_mime TEXT NULL;
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS logo_size INTEGER NULL;
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE cgpa_history ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_name TEXT NULL;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_mime TEXT NULL;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_size INTEGER NULL;
    ALTER TABLE resume_snapshots ADD COLUMN IF NOT EXISTS is_public INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE site_customization ADD COLUMN IF NOT EXISTS version TEXT NOT NULL DEFAULT 'v1';
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS published INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS featured INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE certificates ADD COLUMN IF NOT EXISTS metadata_json TEXT NULL;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS published INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS featured INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS metadata_json TEXT NULL;
    ALTER TABLE cgpa_history ADD COLUMN IF NOT EXISTS published INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE cgpa_history ADD COLUMN IF NOT EXISTS metadata_json TEXT NULL;
    ALTER TABLE experiences ADD COLUMN IF NOT EXISTS featured INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE skills_entries ADD COLUMN IF NOT EXISTS featured INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE achievements ADD COLUMN IF NOT EXISTS featured INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE site_settings DROP CONSTRAINT IF EXISTS site_settings_active_version_check;
    ALTER TABLE site_settings ADD CONSTRAINT site_settings_active_version_check CHECK(active_version IN ('v1', 'v2', 'v3'));
  `);
}
