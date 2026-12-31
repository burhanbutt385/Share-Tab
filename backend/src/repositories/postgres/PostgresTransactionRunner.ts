import type { IPgExecutor } from "../../config/PostgresConnection.js";
import type { ITransactionRunner } from "../interfaces/index.js";

export class PostgresTransactionRunner implements ITransactionRunner {
  constructor(private readonly db: IPgExecutor) {}

  run<T>(work: () => Promise<T>): Promise<T> {
    return this.db.runInTransaction(work);
  }
}
