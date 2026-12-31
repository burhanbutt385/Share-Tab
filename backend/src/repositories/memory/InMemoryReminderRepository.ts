import { Reminder } from "../../models/index.js";
import type { IReminderRepository } from "../interfaces/index.js";

export class InMemoryReminderRepository implements IReminderRepository {
  private readonly store = new Map<string, Reminder>();

  async save(reminder: Reminder): Promise<Reminder> {
    const copy = new Reminder(reminder);
    this.store.set(copy.id, copy);
    return new Reminder(copy);
  }

  async findById(id: string): Promise<Reminder | null> {
    const found = this.store.get(id);
    return found ? new Reminder(found) : null;
  }

  async findByUserId(userId: string): Promise<Reminder[]> {
    return Array.from(this.store.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((r) => new Reminder(r));
  }

  async findBySubscriptionAndDueDate(subscriptionId: string, dueDate: string): Promise<Reminder | null> {
    for (const r of this.store.values()) {
      if (r.subscriptionId === subscriptionId && r.dueDate === dueDate) {
        return new Reminder(r);
      }
    }
    return null;
  }
}
