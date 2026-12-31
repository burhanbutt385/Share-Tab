import { Notification } from "../../models/index.js";
import type { INotificationRepository } from "../interfaces/index.js";

export class InMemoryNotificationRepository implements INotificationRepository {
  private readonly store = new Map<string, Notification>();

  async save(notification: Notification): Promise<Notification> {
    const copy = new Notification(notification);
    this.store.set(copy.id, copy);
    return new Notification(copy);
  }

  async findById(id: string): Promise<Notification | null> {
    const found = this.store.get(id);
    return found ? new Notification(found) : null;
  }

  async findByUserId(userId: string): Promise<Notification[]> {
    return Array.from(this.store.values())
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((n) => new Notification(n));
  }
}
