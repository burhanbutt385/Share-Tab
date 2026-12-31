import type { DatabaseSync } from "node:sqlite";
import { Reminder } from "../../models/index.js";
import type { IReminderRepository } from "../interfaces/index.js";

interface ReminderRow {
  id: string;
  subscription_id: string;
  user_id: string;
  due_date: string;
  message: string;
  acknowledged: number;
  created_at: string;
}

export class SqliteReminderRepository implements IReminderRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(reminder: Reminder): Promise<Reminder> {
    this.db
      .prepare(
        `INSERT INTO reminders (id, subscription_id, user_id, due_date, message, acknowledged, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET acknowledged = excluded.acknowledged, message = excluded.message`,
      )
      .run(
        reminder.id,
        reminder.subscriptionId,
        reminder.userId,
        reminder.dueDate,
        reminder.message,
        reminder.acknowledged ? 1 : 0,
        reminder.createdAt,
      );
    return new Reminder(reminder);
  }

  async findById(id: string): Promise<Reminder | null> {
    const row = this.db.prepare("SELECT * FROM reminders WHERE id = ?").get(id) as ReminderRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByUserId(userId: string): Promise<Reminder[]> {
    const rows = this.db
      .prepare("SELECT * FROM reminders WHERE user_id = ? ORDER BY due_date ASC")
      .all(userId) as unknown as ReminderRow[];
    return rows.map((r) => this.mapRow(r));
  }

  async findBySubscriptionAndDueDate(subscriptionId: string, dueDate: string): Promise<Reminder | null> {
    const row = this.db
      .prepare("SELECT * FROM reminders WHERE subscription_id = ? AND due_date = ?")
      .get(subscriptionId, dueDate) as ReminderRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  private mapRow(row: ReminderRow): Reminder {
    return new Reminder({
      id: row.id,
      subscriptionId: row.subscription_id,
      userId: row.user_id,
      dueDate: row.due_date,
      message: row.message,
      acknowledged: row.acknowledged === 1,
      createdAt: row.created_at,
    });
  }
}
