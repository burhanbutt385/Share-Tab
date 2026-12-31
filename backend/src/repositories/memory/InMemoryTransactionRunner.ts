import type { ITransactionRunner } from "../interfaces/index.js";

export class InMemoryTransactionRunner implements ITransactionRunner {
  run<T>(work: () => T): T {
    return work();
  }
}
