import type { Reminder } from "../../models/index.js";

export interface IReminderRepository {
  save(reminder: Reminder): Promise<Reminder>;
  findById(id: string): Promise<Reminder | null>;
  findByUserId(userId: string): Promise<Reminder[]>;
  findBySubscriptionAndDueDate(subscriptionId: string, dueDate: string): Promise<Reminder | null>;
}
