import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { UnauthorizedError } from "../models/index.js";

/** Cohesive security helper using Node's built-in node:crypto */
export class PasswordTokenHelper {
  constructor(private readonly tokenSecret: string) {}

  hashPassword(password: string): string {
    const salt = randomBytes(16).toString("hex");
    const derived = scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
  }

  verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, keyHex] = parts;
    const derived = scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return timingSafeEqual(derived, keyBuf);
  }

  signToken(userId: string): string {
    const payload = Buffer.from(JSON.stringify({ sub: userId, iat: Date.now() })).toString("base64url");
    const sig = createHmac("sha256", this.tokenSecret).update(payload).digest("base64url");
    return `${payload}.${sig}`;
  }

  verifyToken(token: string): string {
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
    try {
      const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: string };
      if (!parsed.sub) throw new UnauthorizedError("Invalid token payload");
      return parsed.sub;
    } catch {
      throw new UnauthorizedError("Invalid authentication token");
    }
  }
}
