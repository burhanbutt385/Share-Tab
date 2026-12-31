import { Reminder } from "../../models/index.js";
import type { IReminderRepository } from "../interfaces/index.js";

export class InMemoryReminderRepository implements IReminderRepository {
  private readonly store = new Map<string, Reminder>();

  save(reminder: Reminder): Reminder {
    const copy = new Reminder(reminder);
    this.store.set(copy.id, copy);
    return new Reminder(copy);
  }

  findById(id: string): Reminder | null {
    const found = this.store.get(id);
    return found ? new Reminder(found) : null;
  }

  findByUserId(userId: string): Reminder[] {
    return Array.from(this.store.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((r) => new Reminder(r));
  }

  findBySubscriptionAndDueDate(subscriptionId: string, dueDate: string): Reminder | null {
    for (const r of this.store.values()) {
      if (r.subscriptionId === subscriptionId && r.dueDate === dueDate) {
        return new Reminder(r);
      }
    }
    return null;
  }
}
