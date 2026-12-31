import { NotFoundError, Notification } from "../models/index.js";
import type { INotificationRepository } from "../repositories/interfaces/index.js";

export class NotificationService {
  constructor(private readonly notificationRepo: INotificationRepository) {}

  listForUser(userId: string): Promise<Notification[]> {
    return this.notificationRepo.findByUserId(userId);
  }

  async markRead(userId: string, notificationId: string): Promise<Notification> {
    const found = await this.notificationRepo.findById(notificationId);
    if (!found || found.userId !== userId) {
      throw new NotFoundError("Notification not found");
    }
    return this.notificationRepo.save(new Notification({ ...found, read: true }));
  }
}
