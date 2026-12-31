import type { DatabaseSync } from "node:sqlite";
import type { ITransactionRunner } from "../interfaces/index.js";

/** Uses SQLite SAVEPOINT so nested repository transactions compose cleanly */
export class SqliteTransactionRunner implements ITransactionRunner {
  private depth = 0;

  constructor(private readonly db: DatabaseSync) {}

  run<T>(work: () => T): T {
    const sp = `sp_${++this.depth}`;
    this.db.exec(`SAVEPOINT ${sp}`);
    try {
      const result = work();
      this.db.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (err) {
      this.db.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
      this.db.exec(`RELEASE SAVEPOINT ${sp}`);
      throw err;
    } finally {
      this.depth -= 1;
    }
  }
}
