import { NativeModules, Platform } from 'react-native';

export type SqlParam = string | number | boolean | null | undefined;

export interface SqlStatement {
  sql: string;
  params?: SqlParam[];
}

export interface SqlResultRow {
  [column: string]: string | number | null;
}

export interface SqlWriteResult {
  rowsAffected: number;
  lastInsertRowId: number;
}

/**
 * Clean database executor interface so RupeeFlow's repositories can run against:
 * - Android native SQLite (shared with Kotlin NotificationListenerService & Overlay)
 * - In-memory / test SQLite adapters in Jest tests
 * - Future remote Postgres/Supabase sync adapters
 */
export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParam[]): Promise<SqlWriteResult>;
  all<T = SqlResultRow>(sql: string, params?: SqlParam[]): Promise<T[]>;
  get<T = SqlResultRow>(sql: string, params?: SqlParam[]): Promise<T | null>;
  batch(statements: SqlStatement[]): Promise<void>;
}

interface NativeRupeeFlowDb {
  exec(sql: string): Promise<void>;
  run(sql: string, params: Array<string | number | null>): Promise<SqlWriteResult>;
  query(sql: string, params: Array<string | number | null>): Promise<SqlResultRow[]>;
  batch(statements: Array<{ sql: string; params: Array<string | number | null> }>): Promise<void>;
}

function normalizeParams(params?: SqlParam[]): Array<string | number | null> {
  if (!params || params.length === 0) {
    return [];
  }
  return params.map(p => {
    if (p === undefined || p === null) {
      return null;
    }
    if (typeof p === 'boolean') {
      return p ? 1 : 0;
    }
    return p;
  });
}

class AndroidSqliteExecutor implements SqlExecutor {
  private get nativeDb(): NativeRupeeFlowDb {
    const mod = NativeModules.RupeeFlowDb as NativeRupeeFlowDb | undefined;
    if (!mod) {
      throw new Error(
        Platform.OS === 'android'
          ? 'RupeeFlowDb native module is not registered. Rebuild the Android app.'
          : 'RupeeFlow native SQLite module is currently Android-only.',
      );
    }
    return mod;
  }

  async exec(sql: string): Promise<void> {
    await this.nativeDb.exec(sql);
  }

  async run(sql: string, params?: SqlParam[]): Promise<SqlWriteResult> {
    return this.nativeDb.run(sql, normalizeParams(params));
  }

  async all<T = SqlResultRow>(sql: string, params?: SqlParam[]): Promise<T[]> {
    const rows = await this.nativeDb.query(sql, normalizeParams(params));
    return rows as unknown as T[];
  }

  async get<T = SqlResultRow>(sql: string, params?: SqlParam[]): Promise<T | null> {
    const rows = await this.all<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async batch(statements: SqlStatement[]): Promise<void> {
    await this.nativeDb.batch(
      statements.map(s => ({
        sql: s.sql,
        params: normalizeParams(s.params),
      })),
    );
  }
}

export const defaultDb: SqlExecutor = new AndroidSqliteExecutor();
