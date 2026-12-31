import { randomUUID } from "node:crypto";
import { Notification, NotificationType, type CurrencyCode } from "../../models/index.js";
import type { INotificationRepository } from "../../repositories/interfaces/index.js";
import type { DomainEvent, INotificationObserver } from "./DomainEvent.js";

function formatMoney(amountMinor: number, currency: CurrencyCode): string {
  return `${currency} ${(amountMinor / 100).toFixed(2)}`;
}

/** Observer reacting to new shared expenses and recorded settlements */
export class BalanceChangeObserver implements INotificationObserver {
  constructor(private readonly notificationRepo: INotificationRepository) {}

  onEvent(event: DomainEvent): void {
    const now = new Date().toISOString();
    if (event.type === "EXPENSE_CREATED") {
      for (const participantId of event.participantIds) {
        if (participantId === event.paidByUserId) continue;
        this.notificationRepo.save(
          new Notification({
            id: randomUUID(),
            userId: participantId,
            type: NotificationType.EXPENSE_CREATED,
            message: `New shared expense "${event.description}" (${formatMoney(event.amountMinor, event.currency)}) updated your group balance.`,
            read: false,
            createdAt: now,
          }),
        );
      }
    } else if (event.type === "SETTLEMENT_RECORDED") {
      const money = formatMoney(event.amountMinor, event.currency);
      this.notificationRepo.save(
        new Notification({
          id: randomUUID(),
          userId: event.toUserId,
          type: NotificationType.SETTLEMENT_RECORDED,
          message: `Settlement of ${money} recorded toward your balance.`,
          read: false,
          createdAt: now,
        }),
      );
      this.notificationRepo.save(
        new Notification({
          id: randomUUID(),
          userId: event.fromUserId,
          type: NotificationType.SETTLEMENT_RECORDED,
          message: `You recorded a settlement payment of ${money}.`,
          read: false,
          createdAt: now,
        }),
      );
    }
  }
}
