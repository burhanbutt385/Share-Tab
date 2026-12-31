import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../models/index.js";
import type { PublicUser, UserService } from "../../services/index.js";

export const SESSION_COOKIE_NAME = "sda_session";

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

/** Authenticates requests using HttpOnly session cookie (browser) or Bearer header (API clients) */
export function createAuthMiddleware(userService: UserService) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const cookieToken = parseCookie(req.header("cookie"), SESSION_COOKIE_NAME);
      const header = req.header("authorization");
      const bearerToken = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
      const token = cookieToken || bearerToken;

      if (!token) {
        next(new UnauthorizedError("Authentication required"));
        return;
      }
      req.user = await userService.authenticateToken(token);
      next();
    } catch (err) {
      next(err);
    }
  };
}
