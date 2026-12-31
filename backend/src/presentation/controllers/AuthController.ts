import type { Response } from "express";
import type { DemoSeedService, UserService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: I/O only, delegates all logic to UserService & DemoSeedService */
export class AuthController {
  constructor(
    private readonly userService: UserService,
    private readonly demoSeedService: DemoSeedService,
  ) {}

  register = (req: AuthenticatedRequest, res: Response): void => {
    const result = this.userService.register(req.body);
    res.status(201).json(result);
  };

  login = (req: AuthenticatedRequest, res: Response): void => {
    const result = this.userService.login(req.body);
    res.status(200).json(result);
  };

  me = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ user: req.user });
  };

  listUsers = (_req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ users: this.userService.listAll() });
  };

  seedDemo = (req: AuthenticatedRequest, res: Response): void => {
    const today =
      typeof req.body?.asOfDate === "string"
        ? req.body.asOfDate
        : new Date().toISOString().slice(0, 10);
    const result = this.demoSeedService.seedDemo(today);
    res.status(200).json(result);
  };
}
