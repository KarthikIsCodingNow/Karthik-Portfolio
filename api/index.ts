import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { loadConfig } from '../server/config.js';
import { initDatabase } from '../server/db/database.js';
import { ensureInitialAdminFromEnv, seedPortfolioIfEmpty } from '../server/db/seed.js';
import { createApp } from '../server/app.js';

declare global {
  var __portfolioAppPromise: Promise<Express> | undefined;
}

async function getApp(): Promise<Express> {
  if (!globalThis.__portfolioAppPromise) {
    globalThis.__portfolioAppPromise = (async () => {
      const config = loadConfig();
      const db = await initDatabase({
        databaseUrl: config.databaseUrl,
        databasePath: config.databasePath,
        uploadDir: config.uploadDir,
      });
      const ownerId = await ensureInitialAdminFromEnv(db);
      await seedPortfolioIfEmpty(db, ownerId);
      return createApp(db, config);
    })().catch((err) => {
      globalThis.__portfolioAppPromise = undefined;
      throw err;
    });
  }
  return globalThis.__portfolioAppPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const app = await getApp();
  app(req as unknown as Parameters<Express>[0], res as unknown as Parameters<Express>[1]);
}
