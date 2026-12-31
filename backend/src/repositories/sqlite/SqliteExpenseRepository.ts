import type { DatabaseSync } from "node:sqlite";
import { Expense, Split, type CurrencyCode, type SplitType } from "../../models/index.js";
import type { IExpenseRepository } from "../interfaces/index.js";

interface ExpenseRow {
  id: string;
  group_id: string;
  paid_by_user_id: string;
  description: string;
  amount_minor: number;
  currency: CurrencyCode;
  category_id: string;
  split_type: SplitType;
  expense_date: string;
  subscription_id: string | null;
  billing_period_key: string | null;
  created_at: string;
}

interface SplitRow {
  user_id: string;
  amount_minor: number;
}

export class SqliteExpenseRepository implements IExpenseRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(expense: Expense): Promise<Expense> {
    this.db.exec("SAVEPOINT sp_save_expense");
    try {
      this.db
        .prepare(
          `INSERT INTO expenses (
            id, group_id, paid_by_user_id, description, amount_minor, currency,
            category_id, split_type, expense_date, subscription_id, billing_period_key, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
            description = excluded.description,
            amount_minor = excluded.amount_minor,
            category_id = excluded.category_id,
            split_type = excluded.split_type,
            expense_date = excluded.expense_date`,
        )
        .run(
          expense.id,
          expense.groupId,
          expense.paidByUserId,
          expense.description,
          expense.amountMinor,
          expense.currency,
          expense.categoryId,
          expense.splitType,
          expense.expenseDate,
          expense.subscriptionId,
          expense.billingPeriodKey,
          expense.createdAt,
        );

      this.db.prepare("DELETE FROM expense_splits WHERE expense_id = ?").run(expense.id);
      const insertSplit = this.db.prepare(
        "INSERT INTO expense_splits (expense_id, user_id, amount_minor) VALUES (?, ?, ?)",
      );
      for (const split of expense.splits) {
        insertSplit.run(expense.id, split.userId, split.amountMinor);
      }
      this.db.exec("RELEASE SAVEPOINT sp_save_expense");
    } catch (err) {
      this.db.exec("ROLLBACK TO SAVEPOINT sp_save_expense");
      this.db.exec("RELEASE SAVEPOINT sp_save_expense");
      throw err;
    }
    return new Expense(expense);
  }

  async findById(id: string): Promise<Expense | null> {
    const row = this.db.prepare("SELECT * FROM expenses WHERE id = ?").get(id) as ExpenseRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByGroupId(groupId: string): Promise<Expense[]> {
    const rows = this.db
      .prepare("SELECT * FROM expenses WHERE group_id = ? ORDER BY expense_date DESC, created_at DESC")
      .all(groupId) as unknown as ExpenseRow[];
    return rows.map((r) => this.mapRow(r));
  }

  async findByBillingKey(subscriptionId: string, billingPeriodKey: string): Promise<Expense | null> {
    const row = this.db
      .prepare("SELECT * FROM expenses WHERE subscription_id = ? AND billing_period_key = ?")
      .get(subscriptionId, billingPeriodKey) as ExpenseRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async delete(id: string): Promise<void> {
    this.db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
  }

  private mapRow(row: ExpenseRow): Expense {
    const splits = this.db
      .prepare("SELECT user_id, amount_minor FROM expense_splits WHERE expense_id = ? ORDER BY user_id ASC")
      .all(row.id) as unknown as SplitRow[];
    return new Expense({
      id: row.id,
      groupId: row.group_id,
      paidByUserId: row.paid_by_user_id,
      description: row.description,
      amountMinor: row.amount_minor,
      currency: row.currency,
      categoryId: row.category_id,
      splitType: row.split_type,
      expenseDate: row.expense_date,
      subscriptionId: row.subscription_id,
      billingPeriodKey: row.billing_period_key,
      splits: splits.map((s) => new Split({ userId: s.user_id, amountMinor: s.amount_minor })),
      createdAt: row.created_at,
    });
  }
}
