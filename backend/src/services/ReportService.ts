import type { CurrencyCode, Subscription } from "../models/index.js";
import type {
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
  ISubscriptionRepository,
} from "../repositories/interfaces/index.js";
import { assertIsoDate } from "../validators/index.js";
import type { BillingCycleCalculator } from "./BillingCycleCalculator.js";
import type { SettlementService } from "./SettlementService.js";
import type { SpendSummary } from "./SubscriptionService.js";

export interface CategorySpendItem {
  categoryId: string;
  categoryName: string;
  currency: CurrencyCode;
  subscriptionMonthlyMinor: number;
  groupExpenseShareMinor: number;
  totalMinor: number;
}

export interface GroupOutstandingSummary {
  groupId: string;
  groupName: string;
  currency: CurrencyCode;
  userNetMinor: number;
}

export interface DashboardReport {
  asOfDate: string;
  subscriptionSummaries: SpendSummary[];
  spendingByCategory: CategorySpendItem[];
  upcomingBills: Array<{
    subscription: Subscription;
    daysUntilDue: number;
  }>;
  outstandingBalances: GroupOutstandingSummary[];
}

export class ReportService {
  constructor(
    private readonly subscriptionRepo: ISubscriptionRepository,
    private readonly groupRepo: IGroupRepository,
    private readonly expenseRepo: IExpenseRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly settlementService: SettlementService,
    private readonly cycleCalculator: BillingCycleCalculator,
  ) {}

  async getDashboardReport(
    userId: string,
    asOfDate: string,
    upcomingWindowDays = 30,
  ): Promise<DashboardReport> {
    assertIsoDate(asOfDate, "asOfDate");
    const [catList, userSubs, groups] = await Promise.all([
      this.categoryRepo.findAllForUser(userId),
      this.subscriptionRepo.findByUserId(userId),
      this.groupRepo.findByUserId(userId),
    ]);

    const categories = new Map(catList.map((c) => [c.id, c.name]));
    const activeSubs = userSubs.filter((s) => s.active);
    const summaryByCurrency = new Map<CurrencyCode, SpendSummary>();
    const categoryTotals = new Map<string, CategorySpendItem>();

    const getCatRow = (categoryId: string, currency: CurrencyCode): CategorySpendItem => {
      const key = `${categoryId}|${currency}`;
      let row = categoryTotals.get(key);
      if (!row) {
        row = {
          categoryId,
          categoryName: categories.get(categoryId) ?? "Uncategorized",
          currency,
          subscriptionMonthlyMinor: 0,
          groupExpenseShareMinor: 0,
          totalMinor: 0,
        };
        categoryTotals.set(key, row);
      }
      return row;
    };

    const upcomingBills: Array<{ subscription: Subscription; daysUntilDue: number }> = [];

    for (const sub of activeSubs) {
      const monthly = this.cycleCalculator.toMonthlyMinor(sub.amountMinor, sub.billingCycle);
      const yearly = this.cycleCalculator.toYearlyMinor(sub.amountMinor, sub.billingCycle);

      const cur = summaryByCurrency.get(sub.currency) ?? {
        currency: sub.currency,
        monthlyMinor: 0,
        yearlyMinor: 0,
        activeCount: 0,
      };
      cur.monthlyMinor += monthly;
      cur.yearlyMinor += yearly;
      cur.activeCount += 1;
      summaryByCurrency.set(sub.currency, cur);

      const catRow = getCatRow(sub.categoryId, sub.currency);
      catRow.subscriptionMonthlyMinor += monthly;
      catRow.totalMinor += monthly;

      const daysUntilDue = this.cycleCalculator.daysBetween(asOfDate, sub.nextDueDate);
      if (daysUntilDue >= 0 && daysUntilDue <= upcomingWindowDays) {
        upcomingBills.push({ subscription: sub, daysUntilDue });
      }
    }

    upcomingBills.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    const outstandingBalances: GroupOutstandingSummary[] = [];

    for (const group of groups) {
      const expenses = await this.expenseRepo.findByGroupId(group.id);
      for (const expense of expenses) {
        const userSplit = expense.splits.find((s) => s.userId === userId);
        if (userSplit) {
          const catRow = getCatRow(expense.categoryId, expense.currency);
          catRow.groupExpenseShareMinor += userSplit.amountMinor;
          catRow.totalMinor += userSplit.amountMinor;
        }
      }

      const bal = await this.settlementService.getGroupBalances(group.id, userId);
      const mine = bal.netBalances.find((b) => b.userId === userId)?.netMinor ?? 0;
      outstandingBalances.push({
        groupId: group.id,
        groupName: group.name,
        currency: group.currency,
        userNetMinor: mine,
      });
    }

    return {
      asOfDate,
      subscriptionSummaries: Array.from(summaryByCurrency.values()),
      spendingByCategory: Array.from(categoryTotals.values()).sort((a, b) => b.totalMinor - a.totalMinor),
      upcomingBills,
      outstandingBalances,
    };
  }
}
