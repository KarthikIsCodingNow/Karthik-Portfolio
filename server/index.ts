import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.js';
import { initDatabase } from './db/database.js';
import { ensureInitialAdminFromEnv, seedPortfolioIfEmpty } from './db/seed.js';
import { createApp } from './app.js';
import { logInfo } from './logger.js';

function loadLocalEnvFile() {
  if (process.env.NODE_ENV === 'test' || process.env.VERCEL) return;
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined || process.env[key] === '') {
      process.env[key] = val;
    }
  }
}

loadLocalEnvFile();

async function main() {
  const config = loadConfig();
  const db = await initDatabase({
    databaseUrl: config.databaseUrl,
    databasePath: config.databasePath,
    uploadDir: config.uploadDir,
  });
  const ownerId = await ensureInitialAdminFromEnv(db);
  await seedPortfolioIfEmpty(db, ownerId);

  const app = createApp(db, config);

  const server = app.listen(config.port, () => {
    logInfo('server_started', {
      port: config.port,
      env: config.nodeEnv,
      dialect: db.dialect,
    });
  });

  function shutdown() {
    server.close(() => {
      db.close()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
  }

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'Server failed to start');
  process.exit(1);
});
