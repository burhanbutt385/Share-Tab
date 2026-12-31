import type { NextFunction, Request, Response } from "express";
import { DomainError } from "../../models/index.js";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof DomainError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
    res.status(400).json({ error: "Malformed JSON request body" });
    return;
  }
  // Never leak raw internal/SQLite messages to HTTP clients
  console.error("[API 500]", err);
  res.status(500).json({ error: "Internal server error" });
}
