import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../models/index.js";
import type { PublicUser, UserService } from "../../services/index.js";

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export function createAuthMiddleware(userService: UserService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const header = req.header("authorization");
    if (!header || !header.startsWith("Bearer ")) {
      next(new UnauthorizedError("Missing Authorization Bearer token"));
      return;
    }
    const token = header.slice(7).trim();
    req.user = userService.authenticateToken(token);
    next();
  };
}
