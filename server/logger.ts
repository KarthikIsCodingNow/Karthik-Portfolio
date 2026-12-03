const REDACTED_KEYS = new Set([
  'password',
  'newpassword',
  'currentpassword',
  'token',
  'resettoken',
  'sessiontoken',
  'csrftoken',
  'secret',
  'cookie',
  'authorization',
  'email',
  'phone',
  'ip',
]);

function sanitizeValue(value: unknown, key?: string): unknown {
  if (key && REDACTED_KEYS.has(key.toLowerCase())) {
    return '[REDACTED]';
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValue(v, k);
    }
    return out;
  }
  if (typeof value === 'string') {
    // Mask email patterns in arbitrary log strings
    return value.replace(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
      '[REDACTED_EMAIL]'
    );
  }
  return value;
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'test') return;
  const payload = {
    ts: new Date().toISOString(),
    level: 'info',
    event,
    ...(meta ? (sanitizeValue(meta) as Record<string, unknown>) : {}),
  };
  process.stdout.write(JSON.stringify(payload) + '\n');
}

export function logWarn(event: string, meta?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'test') return;
  const payload = {
    ts: new Date().toISOString(),
    level: 'warn',
    event,
    ...(meta ? (sanitizeValue(meta) as Record<string, unknown>) : {}),
  };
  process.stderr.write(JSON.stringify(payload) + '\n');
}

export function logError(event: string, err: unknown): void {
  if (process.env.NODE_ENV === 'test') return;
  const isProd = process.env.NODE_ENV === 'production';
  const payload = {
    ts: new Date().toISOString(),
    level: 'error',
    event,
    message:
      err instanceof Error ? sanitizeValue(err.message) : 'Unexpected error',
    ...(!isProd && err instanceof Error && err.stack
      ? { stack: sanitizeValue(err.stack) }
      : {}),
  };
  process.stderr.write(JSON.stringify(payload) + '\n');
}
