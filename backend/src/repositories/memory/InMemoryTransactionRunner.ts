import type { ITransactionRunner } from "../interfaces/index.js";

export class InMemoryTransactionRunner implements ITransactionRunner {
  async run<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
}
