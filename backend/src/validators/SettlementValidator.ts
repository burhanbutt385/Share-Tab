import { ValidationError, type CurrencyCode, type Group } from "../models/index.js";
import { assertCurrency, assertPositiveInt } from "./ValidationHelpers.js";

export interface CreateSettlementPayload {
  groupId: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  currency: CurrencyCode;
  note?: string | null;
}

export class SettlementValidator {
  validate(payload: CreateSettlementPayload, group: Group): void {
    assertPositiveInt(payload.amountMinor, "amountMinor");
    assertCurrency(payload.currency);
    if (payload.currency !== group.currency) {
      throw new ValidationError(
        `Settlement currency (${payload.currency}) must match group currency (${group.currency})`,
      );
    }
    if (payload.fromUserId === payload.toUserId) {
      throw new ValidationError("Cannot record a settlement to yourself");
    }
    if (!group.memberIds.includes(payload.fromUserId)) {
      throw new ValidationError("fromUserId must be a member of the group");
    }
    if (!group.memberIds.includes(payload.toUserId)) {
      throw new ValidationError("toUserId must be a member of the group");
    }
  }
}
