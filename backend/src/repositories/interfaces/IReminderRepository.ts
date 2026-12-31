import type { Reminder } from "../../models/index.js";

export interface IReminderRepository {
  save(reminder: Reminder): Reminder;
  findById(id: string): Reminder | null;
  findByUserId(userId: string): Reminder[];
  findBySubscriptionAndDueDate(subscriptionId: string, dueDate: string): Reminder | null;
}
