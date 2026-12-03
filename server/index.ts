import { loadConfig } from './config.js';
import { initDatabase } from './db/database.js';
import { ensureInitialAdminFromEnv, seedPortfolioIfEmpty } from './db/seed.js';
import { createApp } from './app.js';
import { logInfo } from './logger.js';

const config = loadConfig();
const db = initDatabase(config.databasePath, config.uploadDir);
const ownerId = ensureInitialAdminFromEnv(db);
seedPortfolioIfEmpty(db, ownerId);

const app = createApp(db, config);

const server = app.listen(config.port, () => {
  logInfo('server_started', {
    port: config.port,
    env: config.nodeEnv,
  });
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
