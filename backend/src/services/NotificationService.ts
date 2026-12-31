import { NotFoundError, Notification } from "../models/index.js";
import type { INotificationRepository } from "../repositories/interfaces/index.js";

export class NotificationService {
  constructor(private readonly notificationRepo: INotificationRepository) {}

  listForUser(userId: string): Notification[] {
    return this.notificationRepo.findByUserId(userId);
  }

  markRead(userId: string, notificationId: string): Notification {
    const found = this.notificationRepo.findById(notificationId);
    if (!found || found.userId !== userId) {
      throw new NotFoundError("Notification not found");
    }
    return this.notificationRepo.save(new Notification({ ...found, read: true }));
  }
}
