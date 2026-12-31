import { ForbiddenError, NotFoundError, Subscription, type CurrencyCode } from "../models/index.js";
import type { SubscriptionFactory } from "../patterns/factories/index.js";
import type {
  ICategoryRepository,
  IGroupRepository,
  ISubscriptionRepository,
} from "../repositories/interfaces/index.js";
import type { SubscriptionPayload, SubscriptionValidator } from "../validators/index.js";
import type { BillingCycleCalculator } from "./BillingCycleCalculator.js";

export interface SpendSummary {
  currency: CurrencyCode;
  monthlyMinor: number;
  yearlyMinor: number;
  activeCount: number;
}

export class SubscriptionService {
  constructor(
    private readonly subscriptionRepo: ISubscriptionRepository,
    private readonly groupRepo: IGroupRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly validator: SubscriptionValidator,
    private readonly factory: SubscriptionFactory,
    private readonly cycleCalculator: BillingCycleCalculator,
  ) {}

  async create(userId: string, payload: SubscriptionPayload): Promise<Subscription> {
    const linkedGroup = payload.groupId ? await this.groupRepo.findById(payload.groupId) : null;
    if (linkedGroup && !linkedGroup.memberIds.includes(userId)) {
      throw new ForbiddenError("You are not a member of the linked group");
    }
    this.validator.validate(payload, linkedGroup);
    if (!(await this.categoryRepo.findById(payload.categoryId))) {
      throw new NotFoundError("Category not found");
    }
    const subscription = this.factory.create(userId, payload);
    return this.subscriptionRepo.save(subscription);
  }

  listForUser(userId: string): Promise<Subscription[]> {
    return this.subscriptionRepo.findByUserId(userId);
  }

  async getById(id: string): Promise<Subscription> {
    const sub = await this.subscriptionRepo.findById(id);
    if (!sub) throw new NotFoundError("Subscription not found");
    return sub;
  }

  async update(userId: string, id: string, patch: Partial<SubscriptionPayload>): Promise<Subscription> {
    const existing = await this.getById(id);
    if (existing.userId !== userId) {
      throw new NotFoundError("Subscription not found");
    }

    const merged: SubscriptionPayload = {
      name: patch.name ?? existing.name,
      amountMinor: patch.amountMinor ?? existing.amountMinor,
      currency: patch.currency ?? existing.currency,
      billingCycle: patch.billingCycle ?? existing.billingCycle,
      nextDueDate: patch.nextDueDate ?? existing.nextDueDate,
      categoryId: patch.categoryId ?? existing.categoryId,
      reminderDaysBefore: patch.reminderDaysBefore ?? existing.reminderDaysBefore,
      active: patch.active ?? existing.active,
      groupId: patch.groupId !== undefined ? patch.groupId : existing.groupId,
      payerUserId: patch.payerUserId !== undefined ? patch.payerUserId : existing.payerUserId,
      splitType: patch.splitType !== undefined ? patch.splitType : existing.splitType,
      splitInputs: patch.splitInputs !== undefined ? patch.splitInputs : existing.splitInputs,
    };

    const linkedGroup = merged.groupId ? await this.groupRepo.findById(merged.groupId) : null;
    if (linkedGroup && !linkedGroup.memberIds.includes(userId)) {
      throw new ForbiddenError("You are not a member of the linked group");
    }
    this.validator.validate(merged, linkedGroup);
    if (!(await this.categoryRepo.findById(merged.categoryId))) {
      throw new NotFoundError("Category not found");
    }

    const updated = new Subscription({
      ...existing,
      name: merged.name.trim(),
      amountMinor: merged.amountMinor,
      currency: merged.currency,
      billingCycle: merged.billingCycle,
      nextDueDate: merged.nextDueDate,
      categoryId: merged.categoryId,
      reminderDaysBefore: merged.reminderDaysBefore ?? existing.reminderDaysBefore,
      active: merged.active ?? existing.active,
      groupId: merged.groupId ?? null,
      payerUserId: merged.groupId ? (merged.payerUserId ?? userId) : null,
      splitType: merged.groupId ? (merged.splitType ?? null) : null,
      splitInputs: merged.groupId ? (merged.splitInputs ?? null) : null,
    });
    return this.subscriptionRepo.save(updated);
  }

  async remove(userId: string, id: string): Promise<void> {
    const existing = await this.getById(id);
    if (existing.userId !== userId) {
      throw new NotFoundError("Subscription not found");
    }
    await this.subscriptionRepo.delete(id);
  }

  async getSpendSummary(userId: string): Promise<SpendSummary[]> {
    const active = (await this.subscriptionRepo.findByUserId(userId)).filter((s) => s.active);
    const byCurrency = new Map<CurrencyCode, SpendSummary>();

    for (const sub of active) {
      const current = byCurrency.get(sub.currency) ?? {
        currency: sub.currency,
        monthlyMinor: 0,
        yearlyMinor: 0,
        activeCount: 0,
      };
      current.monthlyMinor += this.cycleCalculator.toMonthlyMinor(sub.amountMinor, sub.billingCycle);
      current.yearlyMinor += this.cycleCalculator.toYearlyMinor(sub.amountMinor, sub.billingCycle);
      current.activeCount += 1;
      byCurrency.set(sub.currency, current);
    }

    return Array.from(byCurrency.values());
  }
}
