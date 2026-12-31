/** Async unit-of-work transaction boundary keeping Services decoupled from SQLite/PostgreSQL */
export interface ITransactionRunner {
  run<T>(work: () => Promise<T>): Promise<T>;
}
