import type { Response } from "express";
import type {
  BillingCycleCalculator,
  CategoryService,
  SharedSubscriptionBillingService,
  SubscriptionService,
} from "../../services/index.js";
import type { AuthenticatedRequest } from "../middleware/authMiddleware.js";

/** Thin Presentation Controller: handles Subscription & Category HTTP I/O only */
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly sharedBillingService: SharedSubscriptionBillingService,
    private readonly categoryService: CategoryService,
    private readonly cycleCalculator: BillingCycleCalculator,
    private readonly allowCustomAsOfDate: boolean,
  ) {}

  list = (req: AuthenticatedRequest, res: Response): void => {
    const userId = req.user!.id;
    res.status(200).json({
      subscriptions: this.subscriptionService.listForUser(userId),
      summaries: this.subscriptionService.getSpendSummary(userId),
    });
  };

  create = (req: AuthenticatedRequest, res: Response): void => {
    const created = this.subscriptionService.create(req.user!.id, req.body);
    res.status(201).json({ subscription: created });
  };

  update = (req: AuthenticatedRequest, res: Response): void => {
    const updated = this.subscriptionService.update(req.user!.id, String(req.params.id), req.body);
    res.status(200).json({ subscription: updated });
  };

  remove = (req: AuthenticatedRequest, res: Response): void => {
    this.subscriptionService.remove(req.user!.id, String(req.params.id));
    res.status(204).send();
  };

  processDue = (req: AuthenticatedRequest, res: Response): void => {
    const asOfDate =
      this.allowCustomAsOfDate && typeof req.body?.asOfDate === "string"
        ? req.body.asOfDate
        : this.cycleCalculator.todayLocalIso();
    // Scoped strictly to caller's own subscriptions so one user cannot bill other users' groups
    const expenses = this.sharedBillingService.processDueSubscriptions(asOfDate, req.user!.id);
    res.status(200).json({ generatedExpenses: expenses, asOfDate });
  };

  listCategories = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({ categories: this.categoryService.listForUser(req.user!.id) });
  };

  createCategory = (req: AuthenticatedRequest, res: Response): void => {
    const category = this.categoryService.create(req.user!.id, req.body);
    res.status(201).json({ category });
  };
}
