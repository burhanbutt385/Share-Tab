import type { Response } from "express";
import type {
  BillingCycleCalculator,
  DemoSeedService,
  UserService,
} from "../../services/index.js";
import {
  SESSION_COOKIE_NAME,
  type AuthenticatedRequest,
} from "../middleware/authMiddleware.js";

export interface AuthCookieOptions {
  isProduction: boolean;
  tokenTtlMs: number;
}

/** Thin Presentation Controller: I/O & HttpOnly session cookie handling only */
export class AuthController {
  constructor(
    private readonly userService: UserService,
    private readonly demoSeedService: DemoSeedService,
    private readonly cycleCalculator: BillingCycleCalculator,
    private readonly cookieOptions: AuthCookieOptions,
  ) {}

  register = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.userService.register(req.body);
    this.setSessionCookie(res, result.token);
    res.status(201).json(result);
  };

  login = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.userService.login(req.body);
    this.setSessionCookie(res, result.token);
    res.status(200).json(result);
  };

  logout = (_req: AuthenticatedRequest, res: Response): void => {
    const secure = this.cookieOptions.isProduction ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
    );
    res.status(204).send();
  };

  me = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ user: req.user });
  };

  lookupByEmail = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const email = typeof req.query.email === "string" ? req.query.email : "";
    res.status(200).json({ user: await this.userService.lookupByEmail(email) });
  };

  seedDemo = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const today =
      typeof req.body?.asOfDate === "string"
        ? req.body.asOfDate
        : this.cycleCalculator.todayLocalIso();
    const result = await this.demoSeedService.seedDemo(today);
    this.setSessionCookie(res, result.token);
    res.status(200).json(result);
  };

  private setSessionCookie(res: Response, token: string): void {
    const maxAgeSec = Math.floor(this.cookieOptions.tokenTtlMs / 1000);
    const secure = this.cookieOptions.isProduction ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${secure}`,
    );
  }
}
