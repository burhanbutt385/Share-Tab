import type { Response } from "express";
import type { GroupService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Group HTTP I/O only */
export class GroupController {
  constructor(private readonly groupService: GroupService) {}

  list = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ groups: this.groupService.listForUser(req.user!.id) });
  };

  create = (req: AuthenticatedRequest, res: Response): void => {
    const group = this.groupService.create(req.user!.id, req.body);
    res.status(201).json({ group });
  };

  getById = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ group: this.groupService.getById(String(req.params.id)) });
  };

  addMember = (req: AuthenticatedRequest, res: Response): void => {
    const group = this.groupService.addMember(String(req.params.id), String(req.body.userId));
    res.status(200).json({ group });
  };

  removeMember = (req: AuthenticatedRequest, res: Response): void => {
    const group = this.groupService.removeMember(
      String(req.params.id),
      String(req.params.userId),
    );
    res.status(200).json({ group });
  };
}
