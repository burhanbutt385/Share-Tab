import type { DatabaseSync } from "node:sqlite";
import {
  Subscription,
  type BillingCycle,
  type CurrencyCode,
  type SplitInput,
  type SplitType,
} from "../../models/index.js";
import type { ISubscriptionRepository } from "../interfaces/index.js";

interface SubscriptionRow {
  id: string;
  user_id: string;
  name: string;
  amount_minor: number;
  currency: CurrencyCode;
  billing_cycle: BillingCycle;
  next_due_date: string;
  category_id: string;
  reminder_days_before: number;
  active: number;
  group_id: string | null;
  payer_user_id: string | null;
  split_type: SplitType | null;
  split_inputs_json: string | null;
  created_at: string;
}

export class SqliteSubscriptionRepository implements ISubscriptionRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(sub: Subscription): Promise<Subscription> {
    this.db
      .prepare(
        `INSERT INTO subscriptions (
          id, user_id, name, amount_minor, currency, billing_cycle, next_due_date,
          category_id, reminder_days_before, active, group_id, payer_user_id,
          split_type, split_inputs_json, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          amount_minor = excluded.amount_minor,
          currency = excluded.currency,
          billing_cycle = excluded.billing_cycle,
          next_due_date = excluded.next_due_date,
          category_id = excluded.category_id,
          reminder_days_before = excluded.reminder_days_before,
          active = excluded.active,
          group_id = excluded.group_id,
          payer_user_id = excluded.payer_user_id,
          split_type = excluded.split_type,
          split_inputs_json = excluded.split_inputs_json`,
      )
      .run(
        sub.id,
        sub.userId,
        sub.name,
        sub.amountMinor,
        sub.currency,
        sub.billingCycle,
        sub.nextDueDate,
        sub.categoryId,
        sub.reminderDaysBefore,
        sub.active ? 1 : 0,
        sub.groupId,
        sub.payerUserId,
        sub.splitType,
        sub.splitInputs ? JSON.stringify(sub.splitInputs) : null,
        sub.createdAt,
      );
    return new Subscription(sub);
  }

  async findById(id: string): Promise<Subscription | null> {
    const row = this.db
      .prepare("SELECT * FROM subscriptions WHERE id = ?")
      .get(id) as SubscriptionRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByUserId(userId: string): Promise<Subscription[]> {
    const rows = this.db
      .prepare("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_due_date ASC")
      .all(userId) as unknown as SubscriptionRow[];
    return rows.map((r) => this.mapRow(r));
  }

  async findDueShared(asOfDate: string): Promise<Subscription[]> {
    const rows = this.db
      .prepare(
        "SELECT * FROM subscriptions WHERE active = 1 AND group_id IS NOT NULL AND next_due_date <= ?",
      )
      .all(asOfDate) as unknown as SubscriptionRow[];
    return rows.map((r) => this.mapRow(r));
  }

  async findAllActive(): Promise<Subscription[]> {
    const rows = this.db
      .prepare("SELECT * FROM subscriptions WHERE active = 1 ORDER BY next_due_date ASC")
      .all() as unknown as SubscriptionRow[];
    return rows.map((r) => this.mapRow(r));
  }

  async delete(id: string): Promise<void> {
    this.db.prepare("DELETE FROM subscriptions WHERE id = ?").run(id);
  }

  private mapRow(row: SubscriptionRow): Subscription {
    return new Subscription({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      amountMinor: row.amount_minor,
      currency: row.currency,
      billingCycle: row.billing_cycle,
      nextDueDate: row.next_due_date,
      categoryId: row.category_id,
      reminderDaysBefore: row.reminder_days_before,
      active: row.active === 1,
      groupId: row.group_id,
      payerUserId: row.payer_user_id,
      splitType: row.split_type,
      splitInputs: row.split_inputs_json ? (JSON.parse(row.split_inputs_json) as SplitInput[]) : null,
      createdAt: row.created_at,
    });
  }
}
