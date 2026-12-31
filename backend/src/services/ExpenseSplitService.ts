import { randomUUID } from "node:crypto";
import { Expense, ForbiddenError, NotFoundError } from "../models/index.js";
import type { SplitStrategyFactory } from "../patterns/factories/index.js";
import type { IDomainEventBus } from "../patterns/observers/index.js";
import type {
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
} from "../repositories/interfaces/index.js";
import type { CreateExpensePayload, ExpenseValidator } from "../validators/index.js";

export class ExpenseSplitService {
  constructor(
    private readonly expenseRepo: IExpenseRepository,
    private readonly groupRepo: IGroupRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly validator: ExpenseValidator,
    private readonly strategyFactory: SplitStrategyFactory,
    private readonly eventBus: IDomainEventBus,
  ) {}

  async createExpense(payload: CreateExpensePayload, requesterId: string): Promise<Expense> {
    const group = await this.groupRepo.findById(payload.groupId);
    if (!group) throw new NotFoundError("Group not found");
    if (!group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to this group");
    }

    this.validator.validate(payload, group);
    if (!(await this.categoryRepo.findById(payload.categoryId))) {
      throw new NotFoundError("Category not found");
    }

    const strategy = this.strategyFactory.getStrategy(payload.splitType);
    const splits = strategy.calculate(payload.amountMinor, payload.splitInputs);

    const expense = new Expense({
      id: randomUUID(),
      groupId: payload.groupId,
      paidByUserId: payload.paidByUserId,
      description: payload.description.trim(),
      amountMinor: payload.amountMinor,
      currency: payload.currency,
      categoryId: payload.categoryId,
      splitType: payload.splitType,
      expenseDate: payload.expenseDate,
      subscriptionId: payload.subscriptionId ?? null,
      billingPeriodKey: payload.billingPeriodKey ?? null,
      splits,
      createdAt: new Date().toISOString(),
    });

    const saved = await this.expenseRepo.save(expense);
    await this.eventBus.publish({
      type: "EXPENSE_CREATED",
      groupId: saved.groupId,
      description: saved.description,
      paidByUserId: saved.paidByUserId,
      participantIds: saved.splits.map((s) => s.userId),
      amountMinor: saved.amountMinor,
      currency: saved.currency,
    });
    return saved;
  }

  async listForGroup(groupId: string, requesterId: string): Promise<Expense[]> {
    const group = await this.groupRepo.findById(groupId);
    if (!group) throw new NotFoundError("Group not found");
    if (!group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to this group");
    }
    return this.expenseRepo.findByGroupId(groupId);
  }

  async deleteExpense(expenseId: string, requesterId: string): Promise<void> {
    const existing = await this.expenseRepo.findById(expenseId);
    if (!existing) throw new NotFoundError("Expense not found");
    const group = await this.groupRepo.findById(existing.groupId);
    if (!group || !group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to delete this expense");
    }
    await this.expenseRepo.delete(expenseId);
  }
}
