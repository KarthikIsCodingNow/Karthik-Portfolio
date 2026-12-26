import crypto from 'node:crypto';
import path from 'node:path';

export interface AppConfig {
  nodeEnv: string;
  isProd: boolean;
  isTest: boolean;
  isServerless: boolean;
  port: number;
  trustProxy: number | boolean;
  corsOrigins: string[];
  cookieSecure: boolean;
  sessionSecret: string;
  csrfSecret: string;
  databaseUrl?: string;
  databasePath: string;
  uploadDir: string;
  maxUploadBytes: number;
}

const PLACEHOLDER_PREFIX = 'replace-with-';

function loadSecret(envKey: string, isProd: boolean): string {
  const value = process.env[envKey]?.trim();
  if (isProd) {
    if (!value || value.length < 32 || value.startsWith(PLACEHOLDER_PREFIX)) {
      throw new Error(
        `Fatal configuration error: ${envKey} must be set to a random value of at least 32 characters in production.`
      );
    }
    return value;
  }
  if (value && value.length >= 32 && !value.startsWith(PLACEHOLDER_PREFIX)) {
    return value;
  }
  return crypto.randomBytes(32).toString('hex');
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';
  const isServerless = Boolean(process.env.VERCEL);
  const port = Number.parseInt(process.env.PORT || '3000', 10);

  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT configuration.');
  }

  const trustProxyRaw = process.env.TRUST_PROXY || (isServerless ? '1' : '0');
  const trustProxy =
    trustProxyRaw === 'true'
      ? true
      : Number.isFinite(Number(trustProxyRaw))
        ? Number(trustProxyRaw)
        : 0;

  const corsSet = new Set<string>();
  const corsRaw = process.env.CORS_ORIGIN || `http://localhost:${port}`;
  for (const origin of corsRaw.split(',')) {
    const trimmed = origin.trim();
    if (trimmed && trimmed !== '*') {
      corsSet.add(trimmed);
    }
  }
  if (!isProd && !isTest) {
    // Allow local Vite & direct Express dev origins cleanly during development
    corsSet.add(`http://localhost:${port}`);
    corsSet.add(`http://127.0.0.1:${port}`);
    corsSet.add('http://localhost:5173');
    corsSet.add('http://127.0.0.1:5173');
  }
  if (process.env.VERCEL_URL) {
    corsSet.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    corsSet.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  if (process.env.VERCEL_BRANCH_URL) {
    corsSet.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  }

  const cookieSecure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : isProd;

  const databaseUrl =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    undefined;

  const databasePath = path.resolve(
    process.env.DATABASE_PATH ||
      (isServerless ? '/tmp/portfolio.db' : './storage/portfolio.db')
  );
  const uploadDir = path.resolve(
    process.env.UPLOAD_DIR ||
      (isServerless ? '/tmp/uploads' : './storage/uploads')
  );

  return {
    nodeEnv,
    isProd,
    isTest,
    isServerless,
    port,
    trustProxy,
    corsOrigins: Array.from(corsSet),
    cookieSecure,
    sessionSecret: loadSecret('SESSION_SECRET', isProd),
    csrfSecret: loadSecret('CSRF_SECRET', isProd),
    databaseUrl,
    databasePath,
    uploadDir,
    maxUploadBytes: 4 * 1024 * 1024, // 4 MB (fits cleanly under Vercel 4.5 MB payload cap)
  };
}
