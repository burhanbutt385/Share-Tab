import { randomUUID } from "node:crypto";
import { ConflictError, ForbiddenError, Group, NotFoundError, ValidationError } from "../models/index.js";
import type {
  IExpenseRepository,
  IGroupRepository,
  ISettlementRepository,
  IUserRepository,
} from "../repositories/interfaces/index.js";
import { assertValidEmail, type CreateGroupInput, type GroupValidator } from "../validators/index.js";

export class GroupService {
  constructor(
    private readonly groupRepo: IGroupRepository,
    private readonly userRepo: IUserRepository,
    private readonly expenseRepo: IExpenseRepository,
    private readonly settlementRepo: ISettlementRepository,
    private readonly validator: GroupValidator,
  ) {}

  create(creatorId: string, input: CreateGroupInput): Group {
    const clean = this.validator.validateCreate(input, creatorId);
    for (const memberId of clean.memberIds) {
      if (!this.userRepo.findById(memberId)) {
        throw new NotFoundError(`User ${memberId} not found`);
      }
    }

    const group = new Group({
      id: randomUUID(),
      name: clean.name,
      currency: clean.currency,
      createdBy: creatorId,
      memberIds: clean.memberIds,
      createdAt: new Date().toISOString(),
    });
    return this.groupRepo.save(group);
  }

  listForUser(userId: string): Group[] {
    return this.groupRepo.findByUserId(userId);
  }

  getById(groupId: string, requesterId: string): Group {
    return this.requireMembership(groupId, requesterId);
  }

  addMember(groupId: string, requesterId: string, userId: string): Group {
    const group = this.requireMembership(groupId, requesterId);
    if (!this.userRepo.findById(userId)) {
      throw new NotFoundError("User not found");
    }
    if (!group.memberIds.includes(userId)) {
      group.memberIds.push(userId);
    }
    return this.groupRepo.save(group);
  }

  addMemberByEmail(groupId: string, requesterId: string, email: string): Group {
    const group = this.requireMembership(groupId, requesterId);
    const normalized = assertValidEmail(email);
    const target = this.userRepo.findByEmail(normalized);
    if (!target) {
      throw new NotFoundError("No user found with that email");
    }
    if (!group.memberIds.includes(target.id)) {
      group.memberIds.push(target.id);
    }
    return this.groupRepo.save(group);
  }

  removeMember(groupId: string, requesterId: string, userId: string): Group {
    const group = this.requireMembership(groupId, requesterId);
    if (!group.memberIds.includes(userId)) {
      throw new NotFoundError("User is not a member of this group");
    }
    if (group.memberIds.length <= 1) {
      throw new ValidationError("A group must keep at least one member");
    }

    // Prevent removing a member who still owes or is owed money
    let net = 0;
    for (const exp of this.expenseRepo.findByGroupId(groupId)) {
      if (exp.paidByUserId === userId) net += exp.amountMinor;
      for (const s of exp.splits) {
        if (s.userId === userId) net -= s.amountMinor;
      }
    }
    for (const st of this.settlementRepo.findByGroupId(groupId)) {
      if (st.fromUserId === userId) net += st.amountMinor;
      if (st.toUserId === userId) net -= st.amountMinor;
    }
    if (net !== 0) {
      throw new ConflictError("Cannot remove member with a non-zero group balance");
    }

    group.memberIds = group.memberIds.filter((id) => id !== userId);
    return this.groupRepo.save(group);
  }

  private requireMembership(groupId: string, requesterId: string): Group {
    const group = this.groupRepo.findById(groupId);
    if (!group) throw new NotFoundError("Group not found");
    if (!group.memberIds.includes(requesterId)) {
      throw new ForbiddenError("You do not have access to this group");
    }
    return group;
  }
}
