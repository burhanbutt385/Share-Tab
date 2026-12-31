import type { Response } from "express";
import type { GroupService, UserService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Group HTTP I/O & attaches scoped member profiles */
export class GroupController {
  constructor(
    private readonly groupService: GroupService,
    private readonly userService: UserService,
  ) {}

  list = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const groups = await this.groupService.listForUser(req.user!.id);
    const allMemberIds = groups.flatMap((g) => g.memberIds);
    const members = await this.userService.getPublicByIds(allMemberIds);
    res.status(200).json({ groups, members });
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const group = await this.groupService.create(req.user!.id, req.body);
    const members = await this.userService.getPublicByIds(group.memberIds);
    res.status(201).json({ group, members });
  };

  getById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const group = await this.groupService.getById(String(req.params.id), req.user!.id);
    const members = await this.userService.getPublicByIds(group.memberIds);
    res.status(200).json({ group, members });
  };

  addMember = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const groupId = String(req.params.id);
    const group =
      typeof req.body?.email === "string"
        ? await this.groupService.addMemberByEmail(groupId, req.user!.id, req.body.email)
        : await this.groupService.addMember(groupId, req.user!.id, String(req.body?.userId ?? ""));
    const members = await this.userService.getPublicByIds(group.memberIds);
    res.status(200).json({ group, members });
  };

  removeMember = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const group = await this.groupService.removeMember(
      String(req.params.id),
      req.user!.id,
      String(req.params.userId),
    );
    const members = await this.userService.getPublicByIds(group.memberIds);
    res.status(200).json({ group, members });
  };
}
