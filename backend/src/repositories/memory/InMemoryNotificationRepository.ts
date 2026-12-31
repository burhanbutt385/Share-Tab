import { Notification } from "../../models/index.js";
import type { INotificationRepository } from "../interfaces/index.js";

export class InMemoryNotificationRepository implements INotificationRepository {
  private readonly store = new Map<string, Notification>();

  save(notification: Notification): Notification {
    const copy = new Notification(notification);
    this.store.set(copy.id, copy);
    return new Notification(copy);
  }

  findById(id: string): Notification | null {
    const found = this.store.get(id);
    return found ? new Notification(found) : null;
  }

  findByUserId(userId: string): Notification[] {
    return Array.from(this.store.values())
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((n) => new Notification(n));
  }
}
