import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function initDatabase(databasePath: string, uploadDir: string): DatabaseSync {
  const dbDir = path.dirname(databasePath);
  fs.mkdirSync(dbDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(uploadDir, { recursive: true, mode: 0o700 });

  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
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
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe additive column migrations for existing databases (allowlisted identifiers only)
  const IDENT_RE = /^[a-z_]+$/;
  const MIGRATIONS: Array<{ table: string; col: string; sql: string }> = [
    { table: 'users', col: 'totp_secret', sql: 'ALTER TABLE users ADD COLUMN totp_secret TEXT NULL' },
    { table: 'users', col: 'totp_enabled', sql: 'ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0' },
    { table: 'audit_logs', col: 'before_json', sql: 'ALTER TABLE audit_logs ADD COLUMN before_json TEXT NULL' },
    { table: 'audit_logs', col: 'after_json', sql: 'ALTER TABLE audit_logs ADD COLUMN after_json TEXT NULL' },
    { table: 'audit_logs', col: 'prev_hash', sql: 'ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT NULL' },
    { table: 'audit_logs', col: 'entry_hash', sql: 'ALTER TABLE audit_logs ADD COLUMN entry_hash TEXT NULL' },
  ];

  const tableColsCache = new Map<string, Set<string>>();
  for (const m of MIGRATIONS) {
    if (!IDENT_RE.test(m.table) || !IDENT_RE.test(m.col)) continue;
    let cols = tableColsCache.get(m.table);
    if (!cols) {
      const pragmaSql =
        m.table === 'users'
          ? 'PRAGMA table_info(users)'
          : 'PRAGMA table_info(audit_logs)';
      const rows = db.prepare(pragmaSql).all() as Array<{ name: string }>;
      cols = new Set(rows.map((r) => r.name));
      tableColsCache.set(m.table, cols);
    }
    if (!cols.has(m.col)) {
      db.exec(m.sql);
    }
  }

  return db;
}
