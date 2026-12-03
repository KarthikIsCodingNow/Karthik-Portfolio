import { loadConfig } from './config.js';
import { initDatabase } from './db/database.js';
import { ensureInitialAdminFromEnv, seedPortfolioIfEmpty } from './db/seed.js';
import { createApp } from './app.js';
import { logInfo } from './logger.js';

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
