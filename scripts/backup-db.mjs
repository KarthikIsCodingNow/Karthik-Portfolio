import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = path.resolve(process.env.DATABASE_PATH || './storage/portfolio.db');
if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}`);
  process.exit(1);
}

const backupDir = path.resolve('./storage/backups');
fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupFile = path.join(backupDir, `portfolio-${stamp}.db`);

const db = new DatabaseSync(dbPath);
db.prepare('VACUUM INTO ?').run(backupFile);
db.close();

const verifyDb = new DatabaseSync(backupFile);
const integrity = verifyDb.prepare('PRAGMA integrity_check').get();
verifyDb.close();

if (integrity?.integrity_check !== 'ok') {
  fs.unlinkSync(backupFile);
  console.error('Backup failed SQLite integrity_check!');
  process.exit(1);
}

const buf = fs.readFileSync(backupFile);
const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
fs.writeFileSync(`${backupFile}.sha256`, `${sha256}  ${path.basename(backupFile)}\n`, {
  mode: 0o600,
});
fs.chmodSync(backupFile, 0o600);

console.log(`Backup created and verified: ${backupFile} (sha256:${sha256})`);
