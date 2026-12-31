import { Expense } from "../../models/index.js";
import type { IExpenseRepository } from "../interfaces/index.js";

export class InMemoryExpenseRepository implements IExpenseRepository {
  private readonly store = new Map<string, Expense>();

  async save(expense: Expense): Promise<Expense> {
    const copy = new Expense(expense);
    this.store.set(copy.id, copy);
    return new Expense(copy);
  }

  async findById(id: string): Promise<Expense | null> {
    const found = this.store.get(id);
    return found ? new Expense(found) : null;
  }

  async findByGroupId(groupId: string): Promise<Expense[]> {
    return Array.from(this.store.values())
      .filter((e) => e.groupId === groupId)
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      .map((e) => new Expense(e));
  }

  async findByBillingKey(subscriptionId: string, billingPeriodKey: string): Promise<Expense | null> {
    for (const e of this.store.values()) {
      if (e.subscriptionId === subscriptionId && e.billingPeriodKey === billingPeriodKey) {
        return new Expense(e);
      }
    }
    return null;
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
