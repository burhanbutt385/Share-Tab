import type { DatabaseSync } from "node:sqlite";
import { Notification, type NotificationType } from "../../models/index.js";
import type { INotificationRepository } from "../interfaces/index.js";

interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  message: string;
  read: number;
  created_at: string;
}

export class SqliteNotificationRepository implements INotificationRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(notification: Notification): Promise<Notification> {
    this.db
      .prepare(
        `INSERT INTO notifications (id, user_id, type, message, read, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET read = excluded.read`,
      )
      .run(
        notification.id,
        notification.userId,
        notification.type,
        notification.message,
        notification.read ? 1 : 0,
        notification.createdAt,
      );
    return new Notification(notification);
  }

  async findById(id: string): Promise<Notification | null> {
    const row = this.db
      .prepare("SELECT * FROM notifications WHERE id = ?")
      .get(id) as NotificationRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByUserId(userId: string): Promise<Notification[]> {
    const rows = this.db
      .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC")
      .all(userId) as unknown as NotificationRow[];
    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(row: NotificationRow): Notification {
    return new Notification({
      id: row.id,
      userId: row.user_id,
      type: row.type,
      message: row.message,
      read: row.read === 1,
      createdAt: row.created_at,
    });
  }
}
