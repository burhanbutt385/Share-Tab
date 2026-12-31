import { SplitType, Subscription, type Expense } from "../models/index.js";
import type { IDomainEventBus } from "../patterns/observers/index.js";
import type {
  IExpenseRepository,
  IGroupRepository,
  ISubscriptionRepository,
  ITransactionRunner,
} from "../repositories/interfaces/index.js";
import { assertIsoDate } from "../validators/index.js";
import type { BillingCycleCalculator } from "./BillingCycleCalculator.js";
import type { ExpenseSplitService } from "./ExpenseSplitService.js";

/**
 * Automatically generates group expenses/dues for due shared subscriptions.
 * Runs each subscription cycle atomically via ITransactionRunner and isolates per-subscription errors.
 */
export class SharedSubscriptionBillingService {
  constructor(
    private readonly subscriptionRepo: ISubscriptionRepository,
    private readonly groupRepo: IGroupRepository,
    private readonly expenseRepo: IExpenseRepository,
    private readonly txRunner: ITransactionRunner,
    private readonly expenseSplitService: ExpenseSplitService,
    private readonly cycleCalculator: BillingCycleCalculator,
    private readonly eventBus: IDomainEventBus,
  ) {}

  processDueSubscriptions(asOfDate: string, ownerUserId?: string): Expense[] {
    assertIsoDate(asOfDate, "asOfDate");
    const dueSubs = this.subscriptionRepo
      .findDueShared(asOfDate)
      .filter((s) => (ownerUserId ? s.userId === ownerUserId : true));
    const createdExpenses: Expense[] = [];

    for (const sub of dueSubs) {
      if (!sub.groupId) continue;
      const group = this.groupRepo.findById(sub.groupId);
      if (!group) continue;

      try {
        const subCreated = this.txRunner.run(() => {
          const batch: Expense[] = [];
          let currentDue = sub.nextDueDate;
          let guard = 0;

          while (currentDue <= asOfDate && guard < 24) {
            guard += 1;
            const alreadyBilled = this.expenseRepo.findByBillingKey(sub.id, currentDue);
            if (!alreadyBilled) {
              const splitType = sub.splitType ?? SplitType.EQUAL;
              const payerId = sub.payerUserId ?? sub.userId;
              const splitInputs =
                sub.splitInputs && sub.splitInputs.length > 0
                  ? sub.splitInputs
                  : group.memberIds.map((userId) => ({ userId }));

              const expense = this.expenseSplitService.createExpense(
                {
                  groupId: group.id,
                  paidByUserId: payerId,
                  description: `${sub.name} (${currentDue} cycle)`,
                  amountMinor: sub.amountMinor,
                  currency: sub.currency,
                  categoryId: sub.categoryId,
                  splitType,
                  expenseDate: currentDue,
                  splitInputs,
                  subscriptionId: sub.id,
                  billingPeriodKey: currentDue,
                },
                payerId,
              );
              batch.push(expense);
            }
            currentDue = this.cycleCalculator.advanceDate(currentDue, sub.billingCycle);
          }

          if (currentDue !== sub.nextDueDate) {
            this.subscriptionRepo.save(new Subscription({ ...sub, nextDueDate: currentDue }));
          }
          return batch;
        });

        for (const exp of subCreated) {
          createdExpenses.push(exp);
          this.eventBus.publish({
            type: "SHARED_SUBSCRIPTION_BILLED",
            subscriptionName: sub.name,
            groupId: group.id,
            memberIds: group.memberIds,
            billingPeriodKey: exp.billingPeriodKey ?? exp.expenseDate,
            amountMinor: sub.amountMinor,
            currency: sub.currency,
          });
        }
      } catch (err) {
        // Isolate failure so one broken shared subscription never halts billing for other groups
        console.error(
          `[SharedBilling] Skipped subscription ${sub.id}:`,
          err instanceof Error ? err.message : err,
        );
      }
    }

    return createdExpenses;
  }
}
