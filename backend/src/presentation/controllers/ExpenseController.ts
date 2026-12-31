import type { Response } from "express";
import type { ExpenseSplitService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Group Expense HTTP I/O only */
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseSplitService) {}

  listForGroup = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    res.status(200).json({
      expenses: await this.expenseService.listForGroup(String(req.params.groupId), req.user!.id),
    });
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const expense = await this.expenseService.createExpense(
      {
        ...req.body,
        groupId: String(req.params.groupId),
      },
      req.user!.id,
    );
    res.status(201).json({ expense });
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.expenseService.deleteExpense(String(req.params.id), req.user!.id);
    res.status(204).send();
  };
}
