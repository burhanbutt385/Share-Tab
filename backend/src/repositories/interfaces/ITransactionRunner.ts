/** Unit-of-work transaction boundary keeping Services decoupled from SQLite */
export interface ITransactionRunner {
  run<T>(work: () => T): T;
}
