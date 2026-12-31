import type { Response } from "express";
import type { GroupService, UserService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Group HTTP I/O & attaches scoped member profiles */
export class GroupController {
  constructor(
    private readonly groupService: GroupService,
    private readonly userService: UserService,
  ) {}

  list = (req: AuthenticatedRequest, res: Response): void => {
    const groups = this.groupService.listForUser(req.user!.id);
    const allMemberIds = groups.flatMap((g) => g.memberIds);
    const members = this.userService.getPublicByIds(allMemberIds);
    res.status(200).json({ groups, members });
  };

  create = (req: AuthenticatedRequest, res: Response): void => {
    const group = this.groupService.create(req.user!.id, req.body);
    const members = this.userService.getPublicByIds(group.memberIds);
    res.status(201).json({ group, members });
  };

  getById = (req: AuthenticatedRequest, res: Response): void => {
    const group = this.groupService.getById(String(req.params.id), req.user!.id);
    const members = this.userService.getPublicByIds(group.memberIds);
    res.status(200).json({ group, members });
  };

  addMember = (req: AuthenticatedRequest, res: Response): void => {
    const groupId = String(req.params.id);
    const group =
      typeof req.body?.email === "string"
        ? this.groupService.addMemberByEmail(groupId, req.user!.id, req.body.email)
        : this.groupService.addMember(groupId, req.user!.id, String(req.body?.userId ?? ""));
    const members = this.userService.getPublicByIds(group.memberIds);
    res.status(200).json({ group, members });
  };

  removeMember = (req: AuthenticatedRequest, res: Response): void => {
    const group = this.groupService.removeMember(
      String(req.params.id),
      req.user!.id,
      String(req.params.userId),
    );
    const members = this.userService.getPublicByIds(group.memberIds);
    res.status(200).json({ group, members });
  };
}
