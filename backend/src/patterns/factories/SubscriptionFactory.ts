import { randomUUID } from "node:crypto";
import { Subscription } from "../../models/index.js";
import type { SubscriptionPayload } from "../../validators/index.js";

/** Factory Pattern: constructs properly initialized Personal or Shared Subscription instances */
export class SubscriptionFactory {
  create(userId: string, payload: SubscriptionPayload): Subscription {
    const isShared = Boolean(payload.groupId);
    return new Subscription({
      id: randomUUID(),
      userId,
      name: payload.name.trim(),
      amountMinor: payload.amountMinor,
      currency: payload.currency,
      billingCycle: payload.billingCycle,
      nextDueDate: payload.nextDueDate,
      categoryId: payload.categoryId,
      reminderDaysBefore: payload.reminderDaysBefore ?? 3,
      active: payload.active ?? true,
      groupId: isShared ? (payload.groupId ?? null) : null,
      payerUserId: isShared ? (payload.payerUserId ?? userId) : null,
      splitType: isShared ? (payload.splitType ?? null) : null,
      splitInputs: isShared ? (payload.splitInputs ?? null) : null,
      createdAt: new Date().toISOString(),
    });
  }
}
