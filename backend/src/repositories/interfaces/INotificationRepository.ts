import type { Notification } from "../../models/index.js";

export interface INotificationRepository {
  save(notification: Notification): Notification;
  findById(id: string): Notification | null;
  findByUserId(userId: string): Notification[];
}
