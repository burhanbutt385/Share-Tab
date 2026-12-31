import { Expense } from "../../models/index.js";
import type { IExpenseRepository } from "../interfaces/index.js";

export class InMemoryExpenseRepository implements IExpenseRepository {
  private readonly store = new Map<string, Expense>();

  save(expense: Expense): Expense {
    const copy = new Expense(expense);
    this.store.set(copy.id, copy);
    return new Expense(copy);
  }

  findById(id: string): Expense | null {
    const found = this.store.get(id);
    return found ? new Expense(found) : null;
  }

  findByGroupId(groupId: string): Expense[] {
    return Array.from(this.store.values())
      .filter((e) => e.groupId === groupId)
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      .map((e) => new Expense(e));
  }

  findByBillingKey(subscriptionId: string, billingPeriodKey: string): Expense | null {
    for (const e of this.store.values()) {
      if (e.subscriptionId === subscriptionId && e.billingPeriodKey === billingPeriodKey) {
        return new Expense(e);
      }
    }
    return null;
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
