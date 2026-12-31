import { randomUUID } from "node:crypto";
import { ForbiddenError, NotFoundError, Settlement, type CurrencyCode } from "../models/index.js";
import type { IDomainEventBus } from "../patterns/observers/index.js";
import type {
  IExpenseRepository,
  IGroupRepository,
  ISettlementRepository,
} from "../repositories/interfaces/index.js";
import type { CreateSettlementPayload, SettlementValidator } from "../validators/index.js";
import type { DebtSimplifier, SimplifiedTransfer } from "./DebtSimplifier.js";

export interface MemberBalance {
  userId: string;
  netMinor: number;
}

export interface GroupBalanceReport {
  groupId: string;
  currency: CurrencyCode;
  netBalances: MemberBalance[];
  rawDebts: SimplifiedTransfer[];
  simplifiedDebts: SimplifiedTransfer[];
}

export class SettlementService {
  constructor(
    private readonly settlementRepo: ISettlementRepository,
    private readonly expenseRepo: IExpenseRepository,
    private readonly groupRepo: IGroupRepository,
    private readonly validator: SettlementValidator,
    private readonly debtSimplifier: DebtSimplifier,
    private readonly eventBus: IDomainEventBus,
  ) {}

  async getGroupBalances(groupId: string, requesterId: string): Promise<GroupBalanceReport> {
    const group = await this.groupRepo.findById(groupId);
    if (!group) throw new NotFoundError("Group not found");
    if (!group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to this group");
    }

    const net = new Map<string, number>();
    for (const memberId of group.memberIds) {
      net.set(memberId, 0);
    }

    const pairwise = new Map<string, number>();
    const addPairDebt = (from: string, to: string, amount: number): void => {
      if (from === to || amount === 0) return;
      const forward = `${from}|${to}`;
      const reverse = `${to}|${from}`;
      const revAmt = pairwise.get(reverse) ?? 0;
      if (revAmt > amount) {
        pairwise.set(reverse, revAmt - amount);
      } else if (revAmt > 0) {
        pairwise.delete(reverse);
        if (amount - revAmt > 0) pairwise.set(forward, (pairwise.get(forward) ?? 0) + (amount - revAmt));
      } else {
        pairwise.set(forward, (pairwise.get(forward) ?? 0) + amount);
      }
    };

    const [expenses, settlements] = await Promise.all([
      this.expenseRepo.findByGroupId(groupId),
      this.settlementRepo.findByGroupId(groupId),
    ]);

    for (const expense of expenses) {
      net.set(expense.paidByUserId, (net.get(expense.paidByUserId) ?? 0) + expense.amountMinor);
      for (const split of expense.splits) {
        net.set(split.userId, (net.get(split.userId) ?? 0) - split.amountMinor);
        if (split.userId !== expense.paidByUserId) {
          addPairDebt(split.userId, expense.paidByUserId, split.amountMinor);
        }
      }
    }

    for (const settlement of settlements) {
      net.set(settlement.fromUserId, (net.get(settlement.fromUserId) ?? 0) + settlement.amountMinor);
      net.set(settlement.toUserId, (net.get(settlement.toUserId) ?? 0) - settlement.amountMinor);
      addPairDebt(settlement.toUserId, settlement.fromUserId, settlement.amountMinor);
    }

    const rawDebts: SimplifiedTransfer[] = [];
    for (const [key, amountMinor] of pairwise.entries()) {
      if (amountMinor <= 0) continue;
      const [fromUserId, toUserId] = key.split("|");
      rawDebts.push({ fromUserId, toUserId, amountMinor });
    }
    rawDebts.sort((a, b) => b.amountMinor - a.amountMinor);

    const netBalances: MemberBalance[] = Array.from(net.entries()).map(([userId, netMinor]) => ({
      userId,
      netMinor,
    }));

    return {
      groupId: group.id,
      currency: group.currency,
      netBalances,
      rawDebts,
      simplifiedDebts: this.debtSimplifier.simplify(net),
    };
  }

  async recordSettlement(payload: CreateSettlementPayload, requesterId: string): Promise<Settlement> {
    const group = await this.groupRepo.findById(payload.groupId);
    if (!group) throw new NotFoundError("Group not found");
    if (!group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to this group");
    }

    this.validator.validate(payload, group);

    const settlement = new Settlement({
      id: randomUUID(),
      groupId: payload.groupId,
      fromUserId: payload.fromUserId,
      toUserId: payload.toUserId,
      amountMinor: payload.amountMinor,
      currency: payload.currency,
      settledAt: new Date().toISOString(),
      note: payload.note?.trim() || null,
    });

    const saved = await this.settlementRepo.save(settlement);
    await this.eventBus.publish({
      type: "SETTLEMENT_RECORDED",
      groupId: saved.groupId,
      fromUserId: saved.fromUserId,
      toUserId: saved.toUserId,
      amountMinor: saved.amountMinor,
      currency: saved.currency,
    });
    return saved;
  }

  async listForGroup(groupId: string, requesterId: string): Promise<Settlement[]> {
    const group = await this.groupRepo.findById(groupId);
    if (!group) throw new NotFoundError("Group not found");
    if (!group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to this group");
    }
    return this.settlementRepo.findByGroupId(groupId);
  }
}
