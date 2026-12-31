import { randomBytes } from "node:crypto";

export type StorageMode = "sqlite" | "memory";

/** Singleton configuration manager (Proposal Pattern #5) */
export class AppConfig {
  private static instance: AppConfig | null = null;

  public readonly port: number;
  public readonly isProduction: boolean;
  public readonly storageMode: StorageMode;
  public readonly dbPath: string;
  public readonly tokenSecret: string;
  public readonly tokenTtlMs: number;
  public readonly enableDemoSeed: boolean;
  public readonly allowedOrigins: string[];

  private constructor() {
    this.isProduction = process.env.NODE_ENV === "production";
    this.port = Number(process.env.PORT ?? 3001);
    const mode = process.env.STORAGE_MODE;
    this.storageMode = mode === "memory" ? "memory" : "sqlite";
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
      // Never embed a fixed secret in source code; generate an ephemeral 256-bit key in dev
      this.tokenSecret = envSecret && envSecret.length >= 16 ? envSecret : randomBytes(32).toString("hex");
    }

    const ttlHours = Number(process.env.TOKEN_TTL_HOURS ?? 24);
    this.tokenTtlMs = (Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : 24) * 60 * 60 * 1000;

    this.enableDemoSeed =
      process.env.ENABLE_DEMO_SEED !== undefined
        ? process.env.ENABLE_DEMO_SEED === "true"
        : !this.isProduction;

    const rawOrigins = process.env.ALLOWED_ORIGINS;
    this.allowedOrigins = rawOrigins
      ? rawOrigins.split(",").map((s) => s.trim()).filter(Boolean)
      : ["http://localhost:5173", `http://localhost:${this.port}`];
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
