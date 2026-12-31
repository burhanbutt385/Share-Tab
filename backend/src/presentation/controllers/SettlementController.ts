import type { Response } from "express";
import type { SettlementService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Balances & Settlements HTTP I/O only */
export class SettlementController {
  constructor(private readonly settlementService: SettlementService) {}

  getBalances = (req: AuthenticatedRequest, res: Response): void => {
    const balances = this.settlementService.getGroupBalances(
      String(req.params.groupId),
      req.user!.id,
    );
    res.status(200).json(balances);
  };

  list = (req: AuthenticatedRequest, res: Response): void => {
    const settlements = this.settlementService.listForGroup(
      String(req.params.groupId),
      req.user!.id,
    );
    res.status(200).json({ settlements });
  };

  record = (req: AuthenticatedRequest, res: Response): void => {
    const settlement = this.settlementService.recordSettlement(
      {
        ...req.body,
        groupId: String(req.params.groupId),
      },
      req.user!.id,
    );
    res.status(201).json({ settlement });
  };
}
