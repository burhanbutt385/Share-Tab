import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

export interface IPgExecutor {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: R[] }>;
  runInTransaction<T>(work: () => Promise<T>): Promise<T>;
}

const PG_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  user_id TEXT NULL REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  currency TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  next_due_date TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  reminder_days_before INTEGER NOT NULL,
  active BOOLEAN NOT NULL,
  group_id TEXT NULL REFERENCES groups(id) ON DELETE SET NULL,
  payer_user_id TEXT NULL REFERENCES users(id),
  split_type TEXT NULL,
  split_inputs_json TEXT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  paid_by_user_id TEXT NOT NULL REFERENCES users(id),
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  split_type TEXT NOT NULL,
  expense_date TEXT NOT NULL,
  subscription_id TEXT NULL REFERENCES subscriptions(id) ON DELETE SET NULL,
  billing_period_key TEXT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(subscription_id, billing_period_key)
);

CREATE TABLE IF NOT EXISTS expense_splits (
  expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  amount_minor INTEGER NOT NULL,
  PRIMARY KEY (expense_id, user_id)
);

CREATE TABLE IF NOT EXISTS settlements (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  from_user_id TEXT NOT NULL REFERENCES users(id),
  to_user_id TEXT NOT NULL REFERENCES users(id),
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  settled_at TEXT NOT NULL,
  note TEXT NULL
);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  due_date TEXT NOT NULL,
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(subscription_id, due_date)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_due_shared ON subscriptions(active, group_id, next_due_date);
CREATE INDEX IF NOT EXISTS idx_expenses_group_id ON expenses(group_id);
CREATE INDEX IF NOT EXISTS idx_settlements_group_id ON settlements(group_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_id ON reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
`;

/** Singleton PostgreSQL connection pool with AsyncLocalStorage transaction scoping */
export class PostgresConnection implements IPgExecutor {
  private static instance: PostgresConnection | null = null;
  private readonly pool: Pool;
  private readonly txStorage = new AsyncLocalStorage<PoolClient>();
  private initialized = false;

  private constructor(connectionString: string) {
    const isLocal =
      connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    const hasSslMode = connectionString.includes("sslmode=");
    this.pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 30_000,
      ssl: isLocal || hasSslMode ? undefined : { rejectUnauthorized: true },
    });
    // Prevent unhandled 'error' events when Neon scales idle computes to zero
    this.pool.on("error", (err) => {
      console.error("[PostgresConnection] Idle pool client error:", err.message);
    });
  }

  public static getInstance(connectionString: string): PostgresConnection {
    if (!PostgresConnection.instance) {
      PostgresConnection.instance = new PostgresConnection(connectionString);
    }
    return PostgresConnection.instance;
  }

  public async initSchema(): Promise<void> {
    if (this.initialized) return;
    await this.pool.query(PG_SCHEMA_SQL);
    this.initialized = true;
  }

  public async query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: R[] }> {
    const activeClient = this.txStorage.getStore();
    if (activeClient) {
      const res = await activeClient.query<R>(text, params);
      return { rows: res.rows };
    }
    const res = await this.pool.query<R>(text, params);
    return { rows: res.rows };
  }

  public async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    const existing = this.txStorage.getStore();
    if (existing) {
      // Already inside a transaction: isolate with SAVEPOINT
      const sp = `sp_${Date.now()}_${Math.floor(Math.random() * 100_000)}`;
      await existing.query(`SAVEPOINT ${sp}`);
      try {
        const res = await work();
        await existing.query(`RELEASE SAVEPOINT ${sp}`);
        return res;
      } catch (err) {
        await existing.query(`ROLLBACK TO SAVEPOINT ${sp}`);
        await existing.query(`RELEASE SAVEPOINT ${sp}`);
        throw err;
      }
    }

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await this.txStorage.run(client, work);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }

  public static async resetForTests(): Promise<void> {
    if (PostgresConnection.instance) {
      await PostgresConnection.instance.close();
      PostgresConnection.instance = null;
    }
  }
}
