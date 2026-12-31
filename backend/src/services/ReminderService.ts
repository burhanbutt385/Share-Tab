import { randomUUID } from "node:crypto";
import { NotFoundError, Reminder } from "../models/index.js";
import type { IDomainEventBus } from "../patterns/observers/index.js";
import type { IReminderRepository, ISubscriptionRepository } from "../repositories/interfaces/index.js";
import { assertIsoDate } from "../validators/index.js";
import type { BillingCycleCalculator } from "./BillingCycleCalculator.js";

export class ReminderService {
  constructor(
    private readonly subscriptionRepo: ISubscriptionRepository,
    private readonly reminderRepo: IReminderRepository,
    private readonly cycleCalculator: BillingCycleCalculator,
    private readonly eventBus: IDomainEventBus,
  ) {}

  /** Evaluates active subscriptions due within reminderDaysBefore (scoped when ownerUserId is provided) */
  generateUpcomingReminders(asOfDate: string, ownerUserId?: string): Reminder[] {
    assertIsoDate(asOfDate, "asOfDate");
    const activeSubs = this.subscriptionRepo
      .findAllActive()
      .filter((s) => (ownerUserId ? s.userId === ownerUserId : true));
    const created: Reminder[] = [];

    for (const sub of activeSubs) {
      const daysUntilDue = this.cycleCalculator.daysBetween(asOfDate, sub.nextDueDate);
      if (daysUntilDue < 0 || daysUntilDue > sub.reminderDaysBefore) {
        continue;
      }

      const existing = this.reminderRepo.findBySubscriptionAndDueDate(sub.id, sub.nextDueDate);
      if (existing) continue;

      const label =
        daysUntilDue === 0
          ? "due today"
          : daysUntilDue === 1
            ? "due tomorrow"
            : `due in ${daysUntilDue} days`;

      const reminder = this.reminderRepo.save(
        new Reminder({
          id: randomUUID(),
          subscriptionId: sub.id,
          userId: sub.userId,
          dueDate: sub.nextDueDate,
          message: `${sub.name} (${sub.currency} ${(sub.amountMinor / 100).toFixed(2)}) is ${label} (${sub.nextDueDate}).`,
          acknowledged: false,
          createdAt: new Date().toISOString(),
        }),
      );
      created.push(reminder);

      this.eventBus.publish({
        type: "SUBSCRIPTION_DUE_SOON",
        userId: sub.userId,
        subscriptionId: sub.id,
        subscriptionName: sub.name,
        dueDate: sub.nextDueDate,
        amountMinor: sub.amountMinor,
        currency: sub.currency,
      });
    }

    return created;
  }

  listForUser(userId: string): Reminder[] {
    return this.reminderRepo.findByUserId(userId);
  }

  acknowledge(userId: string, reminderId: string): Reminder {
    const reminder = this.reminderRepo.findById(reminderId);
    if (!reminder || reminder.userId !== userId) {
      throw new NotFoundError("Reminder not found");
    }
    return this.reminderRepo.save(new Reminder({ ...reminder, acknowledged: true }));
  }
}
