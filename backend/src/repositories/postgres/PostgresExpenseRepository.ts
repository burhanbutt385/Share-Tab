import type { IPgExecutor } from "../../config/PostgresConnection.js";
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

export class PostgresExpenseRepository implements IExpenseRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(expense: Expense): Promise<Expense> {
    await this.db.runInTransaction(async () => {
      await this.db.query(
        `INSERT INTO expenses (
          id, group_id, paid_by_user_id, description, amount_minor, currency,
          category_id, split_type, expense_date, subscription_id, billing_period_key, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (id) DO UPDATE SET
          description = EXCLUDED.description,
          amount_minor = EXCLUDED.amount_minor,
          category_id = EXCLUDED.category_id,
          split_type = EXCLUDED.split_type,
          expense_date = EXCLUDED.expense_date`,
        [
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
        ],
      );
      await this.db.query("DELETE FROM expense_splits WHERE expense_id = $1", [expense.id]);
      for (const split of expense.splits) {
        await this.db.query(
          "INSERT INTO expense_splits (expense_id, user_id, amount_minor) VALUES ($1, $2, $3)",
          [expense.id, split.userId, split.amountMinor],
        );
      }
    });
    return new Expense(expense);
  }

  async findById(id: string): Promise<Expense | null> {
    const { rows } = await this.db.query<ExpenseRow>("SELECT * FROM expenses WHERE id = $1", [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByGroupId(groupId: string): Promise<Expense[]> {
    const { rows } = await this.db.query<ExpenseRow>(
      "SELECT * FROM expenses WHERE group_id = $1 ORDER BY expense_date DESC, created_at DESC",
      [groupId],
    );
    return Promise.all(rows.map((r) => this.mapRow(r)));
  }

  async findByBillingKey(subscriptionId: string, billingPeriodKey: string): Promise<Expense | null> {
    const { rows } = await this.db.query<ExpenseRow>(
      "SELECT * FROM expenses WHERE subscription_id = $1 AND billing_period_key = $2",
      [subscriptionId, billingPeriodKey],
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async delete(id: string): Promise<void> {
    await this.db.query("DELETE FROM expenses WHERE id = $1", [id]);
  }

  private async mapRow(row: ExpenseRow): Promise<Expense> {
    const { rows: splits } = await this.db.query<SplitRow>(
      "SELECT user_id, amount_minor FROM expense_splits WHERE expense_id = $1 ORDER BY user_id ASC",
      [row.id],
    );
    return new Expense({
      id: row.id,
      groupId: row.group_id,
      paidByUserId: row.paid_by_user_id,
      description: row.description,
      amountMinor: Number(row.amount_minor),
      currency: row.currency,
      categoryId: row.category_id,
      splitType: row.split_type,
      expenseDate: row.expense_date,
      subscriptionId: row.subscription_id,
      billingPeriodKey: row.billing_period_key,
      splits: splits.map(
        (s) => new Split({ userId: s.user_id, amountMinor: Number(s.amount_minor) }),
      ),
      createdAt: row.created_at,
    });
  }
}
