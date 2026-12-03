import { DatabaseSync, SQLInputValue } from 'node:sqlite';
import pg from 'pg';

export interface DbRunResult {
  changes: number;
  lastInsertRowid?: number;
}

export interface DbClient {
  readonly dialect: 'sqlite' | 'postgres';
  queryAll<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<T | undefined>;
  execute(sql: string, params?: unknown[]): Promise<DbRunResult>;
  insertReturningId(sql: string, params?: unknown[]): Promise<number>;
  execRaw(sql: string): Promise<void>;
  close(): Promise<void>;
}

function toSqliteParams(params: unknown[]): SQLInputValue[] {
  return params.map((v) => {
    if (v === undefined) return null;
    if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint' || Buffer.isBuffer(v)) {
      return v as SQLInputValue;
    }
    return String(v);
  });
}

export function convertPlaceholdersToPg(sql: string): string {
  let out = '';
  let paramIdx = 1;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      out += `$${paramIdx++}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export class SqliteDbClient implements DbClient {
  readonly dialect = 'sqlite' as const;

  constructor(private readonly db: DatabaseSync) {}

  async queryAll<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T[]> {
    const rows = this.db.prepare(sql).all(...toSqliteParams(params));
    return rows as unknown as T[];
  }

  async queryOne<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T | undefined> {
    const row = this.db.prepare(sql).get(...toSqliteParams(params));
    return row as unknown as T | undefined;
  }

  async execute(sql: string, params: unknown[] = []): Promise<DbRunResult> {
    const res = this.db.prepare(sql).run(...toSqliteParams(params));
    return {
      changes: Number(res.changes),
      lastInsertRowid: Number(res.lastInsertRowid),
    };
  }

  async insertReturningId(sql: string, params: unknown[] = []): Promise<number> {
    const withReturning = /\bRETURNING\b/i.test(sql)
      ? sql
      : `${sql.trim().replace(/;$/, '')} RETURNING id`;
    const row = this.db
      .prepare(withReturning)
      .get(...toSqliteParams(params)) as { id: number } | undefined;
    return Number(row?.id || 0);
  }

  async execRaw(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

export class PostgresDbClient implements DbClient {
  readonly dialect = 'postgres' as const;

  constructor(private readonly pool: pg.Pool) {}

  async queryAll<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T[]> {
    const res = await this.pool.query(convertPlaceholdersToPg(sql), params);
    return res.rows as T[];
  }

  async queryOne<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<T | undefined> {
    const res = await this.pool.query(convertPlaceholdersToPg(sql), params);
    return (res.rows[0] as T | undefined) ?? undefined;
  }

  async execute(sql: string, params: unknown[] = []): Promise<DbRunResult> {
    const res = await this.pool.query(convertPlaceholdersToPg(sql), params);
    return {
      changes: res.rowCount ?? 0,
    };
  }

  async insertReturningId(sql: string, params: unknown[] = []): Promise<number> {
    const withReturning = /\bRETURNING\b/i.test(sql)
      ? sql
      : `${sql.trim().replace(/;$/, '')} RETURNING id`;
    const res = await this.pool.query(
      convertPlaceholdersToPg(withReturning),
      params
    );
    return Number((res.rows[0] as { id?: number } | undefined)?.id || 0);
  }

  async execRaw(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
