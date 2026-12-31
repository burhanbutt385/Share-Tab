import { randomUUID } from "node:crypto";
import { Notification, NotificationType, type CurrencyCode } from "../../models/index.js";
import type { INotificationRepository } from "../../repositories/interfaces/index.js";
import type { DomainEvent, INotificationObserver } from "./DomainEvent.js";

function formatMoney(amountMinor: number, currency: CurrencyCode): string {
  return `${currency} ${(amountMinor / 100).toFixed(2)}`;
}

/** Observer reacting to upcoming subscription renewals and shared-subscription billing */
export class RenewalReminderObserver implements INotificationObserver {
  constructor(private readonly notificationRepo: INotificationRepository) {}

  onEvent(event: DomainEvent): void {
    const now = new Date().toISOString();
    if (event.type === "SUBSCRIPTION_DUE_SOON") {
      this.notificationRepo.save(
        new Notification({
          id: randomUUID(),
          userId: event.userId,
          type: NotificationType.RENEWAL_REMINDER,
          message: `Upcoming renewal: ${event.subscriptionName} (${formatMoney(event.amountMinor, event.currency)}) is due on ${event.dueDate}.`,
          read: false,
          createdAt: now,
        }),
      );
    } else if (event.type === "SHARED_SUBSCRIPTION_BILLED") {
      for (const memberId of event.memberIds) {
        this.notificationRepo.save(
          new Notification({
            id: randomUUID(),
            userId: memberId,
            type: NotificationType.SHARED_SUBSCRIPTION_BILLED,
            message: `Shared subscription "${event.subscriptionName}" (${formatMoney(event.amountMinor, event.currency)}) was billed for cycle ${event.billingPeriodKey}.`,
            read: false,
            createdAt: now,
          }),
        );
      }
    }
  }
}
