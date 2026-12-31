import type { Expense } from "../../models/index.js";

export interface IExpenseRepository {
  save(expense: Expense): Promise<Expense>;
  findById(id: string): Promise<Expense | null>;
  findByGroupId(groupId: string): Promise<Expense[]>;
  findByBillingKey(subscriptionId: string, billingPeriodKey: string): Promise<Expense | null>;
  delete(id: string): Promise<void>;
}
