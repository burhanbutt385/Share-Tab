import { SplitType, Subscription, type Expense } from "../models/index.js";
import type { IDomainEventBus } from "../patterns/observers/index.js";
import type {
  IExpenseRepository,
  IGroupRepository,
  ISubscriptionRepository,
} from "../repositories/interfaces/index.js";
import type { BillingCycleCalculator } from "./BillingCycleCalculator.js";
import type { ExpenseSplitService } from "./ExpenseSplitService.js";

/** Automatically generates group expenses/dues for due shared subscriptions (idempotent per cycle) */
export class SharedSubscriptionBillingService {
  constructor(
    private readonly subscriptionRepo: ISubscriptionRepository,
    private readonly groupRepo: IGroupRepository,
    private readonly expenseRepo: IExpenseRepository,
    private readonly expenseSplitService: ExpenseSplitService,
    private readonly cycleCalculator: BillingCycleCalculator,
    private readonly eventBus: IDomainEventBus,
  ) {}

  processDueSubscriptions(asOfDate: string): Expense[] {
    const dueSubs = this.subscriptionRepo.findDueShared(asOfDate);
    const createdExpenses: Expense[] = [];

    for (const sub of dueSubs) {
      if (!sub.groupId) continue;
      const group = this.groupRepo.findById(sub.groupId);
      if (!group) continue;

      let currentDue = sub.nextDueDate;
      // Process every due billing cycle up to asOfDate (safe cap against malformed historical dates)
      let guard = 0;
      while (currentDue <= asOfDate && guard < 24) {
        guard += 1;
        const alreadyBilled = this.expenseRepo.findByBillingKey(sub.id, currentDue);
        if (!alreadyBilled) {
          const splitType = sub.splitType ?? SplitType.EQUAL;
          const splitInputs =
            sub.splitInputs && sub.splitInputs.length > 0
              ? sub.splitInputs
              : group.memberIds.map((userId) => ({ userId }));

          const expense = this.expenseSplitService.createExpense({
            groupId: group.id,
            paidByUserId: sub.payerUserId ?? sub.userId,
            description: `${sub.name} (${currentDue} cycle)`,
            amountMinor: sub.amountMinor,
            currency: sub.currency,
            categoryId: sub.categoryId,
            splitType,
            expenseDate: currentDue,
            splitInputs,
            subscriptionId: sub.id,
            billingPeriodKey: currentDue,
          });
          createdExpenses.push(expense);

          this.eventBus.publish({
            type: "SHARED_SUBSCRIPTION_BILLED",
            subscriptionName: sub.name,
            groupId: group.id,
            memberIds: group.memberIds,
            billingPeriodKey: currentDue,
            amountMinor: sub.amountMinor,
            currency: sub.currency,
          });
        }
        currentDue = this.cycleCalculator.advanceDate(currentDue, sub.billingCycle);
      }

      if (currentDue !== sub.nextDueDate) {
        this.subscriptionRepo.save(new Subscription({ ...sub, nextDueDate: currentDue }));
      }
    }

    return createdExpenses;
  }
}
