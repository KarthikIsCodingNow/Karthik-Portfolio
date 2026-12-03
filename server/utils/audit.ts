import { DatabaseSync } from 'node:sqlite';
import { sha256Hex } from './crypto.js';

export interface AuditEventInput {
  userId: number | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  before?: unknown;
  after?: unknown;
}

function computeEntryHash(payload: {
  prevHash: string;
  userId: number | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  beforeJson: string | null;
  afterJson: string | null;
  createdAt: string;
}): string {
  return sha256Hex(JSON.stringify(payload));
}

export function recordAuditEvent(
  db: DatabaseSync,
  event: AuditEventInput
): void {
  const latest = db
    .prepare('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1')
    .get() as { entry_hash: string | null } | undefined;

  const prevHash = latest?.entry_hash || 'GENESIS';
  const createdAt = new Date().toISOString();
  const resourceId = event.resourceId ?? null;
  const beforeJson =
    event.before !== undefined ? JSON.stringify(event.before) : null;
  const afterJson =
    event.after !== undefined ? JSON.stringify(event.after) : null;

  const entryHash = computeEntryHash({
    prevHash,
    userId: event.userId,
    action: event.action,
    resourceType: event.resourceType,
    resourceId,
    beforeJson,
    afterJson,
    createdAt,
  });

  db.prepare(
    `INSERT INTO audit_logs (
      user_id, action, resource_type, resource_id,
      before_json, after_json, prev_hash, entry_hash, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    event.userId,
    event.action,
    event.resourceType,
    resourceId,
    beforeJson,
    afterJson,
    prevHash,
    entryHash,
    createdAt
  );
}

export function verifyAuditChain(db: DatabaseSync): {
  valid: boolean;
  checkedEntries: number;
} {
  const rows = db
    .prepare(
      `SELECT id, user_id, action, resource_type, resource_id,
              before_json, after_json, prev_hash, entry_hash, created_at
       FROM audit_logs ORDER BY id ASC`
    )
    .all() as Array<{
    id: number;
    user_id: number | null;
    action: string;
    resource_type: string;
    resource_id: string | null;
    before_json: string | null;
    after_json: string | null;
    prev_hash: string | null;
    entry_hash: string | null;
    created_at: string;
  }>;

  let expectedPrev = 'GENESIS';
  let checked = 0;

  for (const row of rows) {
    // Legacy rows created before hash-chaining start a clean anchor if unhashed
    if (!row.entry_hash) {
      continue;
    }
    checked++;
    if (row.prev_hash !== expectedPrev) {
      return { valid: false, checkedEntries: checked };
    }
    const recalculated = computeEntryHash({
      prevHash: row.prev_hash,
      userId: row.user_id,
      action: row.action,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      beforeJson: row.before_json,
      afterJson: row.after_json,
      createdAt: row.created_at,
    });
    if (recalculated !== row.entry_hash) {
      return { valid: false, checkedEntries: checked };
    }
    expectedPrev = row.entry_hash;
  }

  return { valid: true, checkedEntries: checked };
}
