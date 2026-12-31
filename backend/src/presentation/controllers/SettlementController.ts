import type { Response } from "express";
import type { SettlementService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Balances & Settlements HTTP I/O only */
export class SettlementController {
  constructor(private readonly settlementService: SettlementService) {}

  getBalances = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const balances = await this.settlementService.getGroupBalances(
      String(req.params.groupId),
      req.user!.id,
    );
    res.status(200).json(balances);
  };

  list = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const settlements = await this.settlementService.listForGroup(
      String(req.params.groupId),
      req.user!.id,
    );
    res.status(200).json({ settlements });
  };

  record = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const settlement = await this.settlementService.recordSettlement(
      {
        ...req.body,
        groupId: String(req.params.groupId),
      },
      req.user!.id,
    );
    res.status(201).json({ settlement });
  };
}
