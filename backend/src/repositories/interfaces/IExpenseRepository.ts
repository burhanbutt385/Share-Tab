import type { Expense } from "../../models/index.js";

export interface IExpenseRepository {
  save(expense: Expense): Expense;
  findById(id: string): Expense | null;
  findByGroupId(groupId: string): Expense[];
  findByBillingKey(subscriptionId: string, billingPeriodKey: string): Expense | null;
  delete(id: string): void;
}
