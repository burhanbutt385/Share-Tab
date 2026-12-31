export type StorageMode = "sqlite" | "memory";

/** Singleton configuration manager (Proposal Pattern #5) */
export class AppConfig {
  private static instance: AppConfig | null = null;

  public readonly port: number;
  public readonly storageMode: StorageMode;
  public readonly dbPath: string;
  public readonly tokenSecret: string;

  private constructor() {
    this.port = Number(process.env.PORT ?? 3001);
    const mode = process.env.STORAGE_MODE;
    this.storageMode = mode === "memory" ? "memory" : "sqlite";
    this.dbPath = process.env.DB_PATH ?? "./data/tracker.db";
    this.tokenSecret = process.env.TOKEN_SECRET ?? "sda-dev-secret-change-in-prod";
  }

  public static getInstance(): AppConfig {
    if (!AppConfig.instance) {
      AppConfig.instance = new AppConfig();
    }
    return AppConfig.instance;
  }

  public static resetForTests(): void {
    AppConfig.instance = null;
  }
}
