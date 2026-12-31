import type { NextFunction, Request, Response } from "express";

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
}

/** Per-IP sliding-window rate limiter protecting auth endpoints from brute force & scrypt DoS */
export function createRateLimiter(options: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const key = req.ip || req.socket.remoteAddress || "unknown";

    const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + options.windowMs - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({ error: "Too many authentication attempts. Please try again later." });
      return;
    }

    recent.push(now);
    hits.set(key, recent);

    // Opportunistic cleanup so the map stays bounded under IP churn
    if (hits.size > 5000) {
      for (const [ip, timestamps] of hits.entries()) {
        if (timestamps.every((ts) => ts <= cutoff)) hits.delete(ip);
      }
    }

    next();
  };
}
