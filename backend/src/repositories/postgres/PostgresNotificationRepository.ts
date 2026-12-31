import type { IPgExecutor } from "../../config/PostgresConnection.js";
import { Notification, type NotificationType } from "../../models/index.js";
import type { INotificationRepository } from "../interfaces/index.js";

interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  message: string;
  read: boolean;
  created_at: string;
}

export class PostgresNotificationRepository implements INotificationRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(notification: Notification): Promise<Notification> {
    await this.db.query(
      `INSERT INTO notifications (id, user_id, type, message, read, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET read = EXCLUDED.read`,
      [
        notification.id,
        notification.userId,
        notification.type,
        notification.message,
        notification.read,
        notification.createdAt,
      ],
    );
    return new Notification(notification);
  }

  async findById(id: string): Promise<Notification | null> {
    const { rows } = await this.db.query<NotificationRow>(
      "SELECT * FROM notifications WHERE id = $1",
      [id],
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<Notification[]> {
    const { rows } = await this.db.query<NotificationRow>(
      "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC",
      [userId],
    );
    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(row: NotificationRow): Notification {
    return new Notification({
      id: row.id,
      userId: row.user_id,
      type: row.type,
      message: row.message,
      read: Boolean(row.read),
      createdAt: row.created_at,
    });
  }
}
