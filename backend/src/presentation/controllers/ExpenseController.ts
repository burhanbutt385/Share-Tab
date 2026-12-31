import type { Response } from "express";
import type { ExpenseSplitService } from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Group Expense HTTP I/O only */
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseSplitService) {}

  listForGroup = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ expenses: this.expenseService.listForGroup(String(req.params.groupId)) });
  };

  create = (req: AuthenticatedRequest, res: Response): void => {
    const expense = this.expenseService.createExpense({
      ...req.body,
      groupId: String(req.params.groupId),
    });
    res.status(201).json({ expense });
  };

  remove = (req: AuthenticatedRequest, res: Response): void => {
    this.expenseService.deleteExpense(String(req.params.id));
    res.status(204).send();
  };
}
