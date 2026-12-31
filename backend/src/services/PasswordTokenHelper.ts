import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { UnauthorizedError } from "../models/index.js";

const scryptAsync = promisify(scrypt);
const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** Cohesive security helper using async scrypt (non-blocking) and expiring HMAC-SHA256 tokens */
export class PasswordTokenHelper {
  constructor(
    private readonly tokenSecret: string,
    public readonly tokenTtlMs: number = DEFAULT_TOKEN_TTL_MS,
  ) {}

  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    const derived = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${salt}:${derived.toString("hex")}`;
  }

  async verifyPassword(password: string, storedHash: string): Promise<boolean> {
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, keyHex] = parts;
    const derived = (await scryptAsync(password, salt, 64)) as Buffer;
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return timingSafeEqual(derived, keyBuf);
  }

  signToken(userId: string, now: number = Date.now(), ttlMs: number = this.tokenTtlMs): string {
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, iat: now, exp: now + ttlMs }),
    ).toString("base64url");
    const sig = createHmac("sha256", this.tokenSecret).update(payload).digest("base64url");
    return `${payload}.${sig}`;
  }

  verifyToken(token: string, now: number = Date.now()): string {
    const parts = token.split(".");
    if (parts.length !== 2) {
      throw new UnauthorizedError("Invalid authentication token");
    }
    const [payload, sig] = parts;
    const expected = createHmac("sha256", this.tokenSecret).update(payload).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expected);
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      throw new UnauthorizedError("Invalid authentication token");
    }
    let parsed: { sub?: string; exp?: number };
    try {
      parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
        sub?: string;
        exp?: number;
      };
    } catch {
      throw new UnauthorizedError("Invalid authentication token");
    }
    if (!parsed.sub || typeof parsed.exp !== "number") {
      throw new UnauthorizedError("Invalid authentication token");
    }
    if (now > parsed.exp) {
      throw new UnauthorizedError("Authentication token has expired");
    }
    return parsed.sub;
  }
}
