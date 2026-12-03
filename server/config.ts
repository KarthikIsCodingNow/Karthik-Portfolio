import crypto from 'node:crypto';
import path from 'node:path';

export interface AppConfig {
  nodeEnv: string;
  isProd: boolean;
  isTest: boolean;
  port: number;
  trustProxy: number | boolean;
  corsOrigins: string[];
  cookieSecure: boolean;
  sessionSecret: string;
  csrfSecret: string;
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
  // Ephemeral secret generated in memory for local development/testing only.
  return crypto.randomBytes(32).toString('hex');
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';
  const port = Number.parseInt(process.env.PORT || '3000', 10);

  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT configuration.');
  }

  const trustProxyRaw = process.env.TRUST_PROXY || '0';
  const trustProxy =
    trustProxyRaw === 'true'
      ? true
      : Number.isFinite(Number(trustProxyRaw))
        ? Number(trustProxyRaw)
        : 0;

  const corsRaw = process.env.CORS_ORIGIN || `http://localhost:${port}`;
  const corsOrigins = corsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');

  const cookieSecure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : isProd;

  const databasePath = path.resolve(
    process.env.DATABASE_PATH || './storage/portfolio.db'
  );
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || './storage/uploads');

  return {
    nodeEnv,
    isProd,
    isTest,
    port,
    trustProxy,
    corsOrigins,
    cookieSecure,
    sessionSecret: loadSecret('SESSION_SECRET', isProd),
    csrfSecret: loadSecret('CSRF_SECRET', isProd),
    databasePath,
    uploadDir,
    maxUploadBytes: 5 * 1024 * 1024, // 5 MB strict ceiling
  };
}
