import type { IPgExecutor } from "../../config/PostgresConnection.js";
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
  active: boolean;
  group_id: string | null;
  payer_user_id: string | null;
  split_type: SplitType | null;
  split_inputs_json: string | null;
  created_at: string;
}

export class PostgresSubscriptionRepository implements ISubscriptionRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(sub: Subscription): Promise<Subscription> {
    await this.db.query(
      `INSERT INTO subscriptions (
        id, user_id, name, amount_minor, currency, billing_cycle, next_due_date,
        category_id, reminder_days_before, active, group_id, payer_user_id,
        split_type, split_inputs_json, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        amount_minor = EXCLUDED.amount_minor,
        currency = EXCLUDED.currency,
        billing_cycle = EXCLUDED.billing_cycle,
        next_due_date = EXCLUDED.next_due_date,
        category_id = EXCLUDED.category_id,
        reminder_days_before = EXCLUDED.reminder_days_before,
        active = EXCLUDED.active,
        group_id = EXCLUDED.group_id,
        payer_user_id = EXCLUDED.payer_user_id,
        split_type = EXCLUDED.split_type,
        split_inputs_json = EXCLUDED.split_inputs_json`,
      [
        sub.id,
        sub.userId,
        sub.name,
        sub.amountMinor,
        sub.currency,
        sub.billingCycle,
        sub.nextDueDate,
        sub.categoryId,
        sub.reminderDaysBefore,
        sub.active,
        sub.groupId,
        sub.payerUserId,
        sub.splitType,
        sub.splitInputs ? JSON.stringify(sub.splitInputs) : null,
        sub.createdAt,
      ],
    );
    return new Subscription(sub);
  }

  async findById(id: string): Promise<Subscription | null> {
    const { rows } = await this.db.query<SubscriptionRow>(
      "SELECT * FROM subscriptions WHERE id = $1",
      [id],
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<Subscription[]> {
    const { rows } = await this.db.query<SubscriptionRow>(
      "SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY next_due_date ASC",
      [userId],
    );
    return rows.map((r) => this.mapRow(r));
  }

  async findDueShared(asOfDate: string): Promise<Subscription[]> {
    const { rows } = await this.db.query<SubscriptionRow>(
      "SELECT * FROM subscriptions WHERE active = TRUE AND group_id IS NOT NULL AND next_due_date <= $1",
      [asOfDate],
    );
    return rows.map((r) => this.mapRow(r));
  }

  async findAllActive(): Promise<Subscription[]> {
    const { rows } = await this.db.query<SubscriptionRow>(
      "SELECT * FROM subscriptions WHERE active = TRUE ORDER BY next_due_date ASC",
    );
    return rows.map((r) => this.mapRow(r));
  }

  async delete(id: string): Promise<void> {
    await this.db.query("DELETE FROM subscriptions WHERE id = $1", [id]);
  }

  private mapRow(row: SubscriptionRow): Subscription {
    return new Subscription({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      amountMinor: Number(row.amount_minor),
      currency: row.currency,
      billingCycle: row.billing_cycle,
      nextDueDate: row.next_due_date,
      categoryId: row.category_id,
      reminderDaysBefore: Number(row.reminder_days_before),
      active: Boolean(row.active),
      groupId: row.group_id,
      payerUserId: row.payer_user_id,
      splitType: row.split_type,
      splitInputs: row.split_inputs_json ? (JSON.parse(row.split_inputs_json) as SplitInput[]) : null,
      createdAt: row.created_at,
    });
  }
}
