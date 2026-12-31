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

  list = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const [subscriptions, summaries] = await Promise.all([
      this.subscriptionService.listForUser(userId),
      this.subscriptionService.getSpendSummary(userId),
    ]);
    res.status(200).json({ subscriptions, summaries });
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const created = await this.subscriptionService.create(req.user!.id, req.body);
    res.status(201).json({ subscription: created });
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const updated = await this.subscriptionService.update(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    res.status(200).json({ subscription: updated });
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.subscriptionService.remove(req.user!.id, String(req.params.id));
    res.status(204).send();
  };

  processDue = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const asOfDate =
      this.allowCustomAsOfDate && typeof req.body?.asOfDate === "string"
        ? req.body.asOfDate
        : this.cycleCalculator.todayLocalIso();
    const expenses = await this.sharedBillingService.processDueSubscriptions(
      asOfDate,
      req.user!.id,
    );
    res.status(200).json({ generatedExpenses: expenses, asOfDate });
  };

  listCategories = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    res.status(200).json({ categories: await this.categoryService.listForUser(req.user!.id) });
  };

  createCategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const category = await this.categoryService.create(req.user!.id, req.body);
    res.status(201).json({ category });
  };
}
