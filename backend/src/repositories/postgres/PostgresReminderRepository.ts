import type { IPgExecutor } from "../../config/PostgresConnection.js";
import { Reminder } from "../../models/index.js";
import type { IReminderRepository } from "../interfaces/index.js";

interface ReminderRow {
  id: string;
  subscription_id: string;
  user_id: string;
  due_date: string;
  message: string;
  acknowledged: boolean;
  created_at: string;
}

export class PostgresReminderRepository implements IReminderRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(reminder: Reminder): Promise<Reminder> {
    await this.db.query(
      `INSERT INTO reminders (id, subscription_id, user_id, due_date, message, acknowledged, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET acknowledged = EXCLUDED.acknowledged, message = EXCLUDED.message`,
      [
        reminder.id,
        reminder.subscriptionId,
        reminder.userId,
        reminder.dueDate,
        reminder.message,
        reminder.acknowledged,
        reminder.createdAt,
      ],
    );
    return new Reminder(reminder);
  }

  async findById(id: string): Promise<Reminder | null> {
    const { rows } = await this.db.query<ReminderRow>("SELECT * FROM reminders WHERE id = $1", [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<Reminder[]> {
    const { rows } = await this.db.query<ReminderRow>(
      "SELECT * FROM reminders WHERE user_id = $1 ORDER BY due_date ASC",
      [userId],
    );
    return rows.map((r) => this.mapRow(r));
  }

  async findBySubscriptionAndDueDate(
    subscriptionId: string,
    dueDate: string,
  ): Promise<Reminder | null> {
    const { rows } = await this.db.query<ReminderRow>(
      "SELECT * FROM reminders WHERE subscription_id = $1 AND due_date = $2",
      [subscriptionId, dueDate],
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  private mapRow(row: ReminderRow): Reminder {
    return new Reminder({
      id: row.id,
      subscriptionId: row.subscription_id,
      userId: row.user_id,
      dueDate: row.due_date,
      message: row.message,
      acknowledged: Boolean(row.acknowledged),
      createdAt: row.created_at,
    });
  }
}
