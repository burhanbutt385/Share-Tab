import { randomBytes } from "node:crypto";

export type StorageMode = "sqlite" | "memory" | "postgres";

/** Singleton configuration manager (Proposal Pattern #5) */
export class AppConfig {
  private static instance: AppConfig | null = null;

  public readonly port: number;
  public readonly isProduction: boolean;
  public readonly storageMode: StorageMode;
  public readonly dbPath: string;
  public readonly databaseUrl: string | null;
  public readonly tokenSecret: string;
  public readonly tokenTtlMs: number;
  public readonly enableDemoSeed: boolean;
  public readonly allowedOrigins: string[];

  private constructor() {
    this.isProduction = process.env.NODE_ENV === "production";
    this.port = Number(process.env.PORT ?? 3001);
    this.databaseUrl = process.env.DATABASE_URL ?? null;

    const mode = process.env.STORAGE_MODE;
    if (mode === "memory" || mode === "sqlite" || mode === "postgres") {
      this.storageMode = mode;
    } else {
      // Auto-select postgres when DATABASE_URL is configured (e.g. Render + Neon)
      this.storageMode = this.databaseUrl ? "postgres" : "sqlite";
    }

    if (this.storageMode === "postgres" && !this.databaseUrl) {
      throw new Error("DATABASE_URL environment variable is required when STORAGE_MODE=postgres");
    }

    this.dbPath = process.env.DB_PATH ?? "./data/tracker.db";

    const envSecret = process.env.TOKEN_SECRET;
    if (this.isProduction) {
      if (!envSecret || envSecret.length < 32) {
        throw new Error(
          "TOKEN_SECRET environment variable (minimum 32 characters) is required in production",
        );
      }
      this.tokenSecret = envSecret;
    } else {
      this.tokenSecret =
        envSecret && envSecret.length >= 16 ? envSecret : randomBytes(32).toString("hex");
    }

    const ttlHours = Number(process.env.TOKEN_TTL_HOURS ?? 24);
    this.tokenTtlMs = (Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : 24) * 60 * 60 * 1000;

    this.enableDemoSeed =
      process.env.ENABLE_DEMO_SEED !== undefined
        ? process.env.ENABLE_DEMO_SEED === "true"
        : !this.isProduction;

    const rawOrigins = process.env.ALLOWED_ORIGINS;
    if (rawOrigins) {
      this.allowedOrigins = rawOrigins
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      const defaults = ["http://localhost:5173", `http://localhost:${this.port}`];
      if (process.env.RENDER_EXTERNAL_URL) {
        defaults.push(process.env.RENDER_EXTERNAL_URL);
      }
      this.allowedOrigins = defaults;
    }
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
