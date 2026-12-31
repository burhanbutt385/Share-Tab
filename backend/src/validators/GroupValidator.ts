import { ValidationError, type CurrencyCode } from "../models/index.js";
import { assertCurrency, assertNonEmpty } from "./ValidationHelpers.js";

export interface CreateGroupInput {
  name: string;
  currency: CurrencyCode;
  memberIds: string[];
}

export class GroupValidator {
  validateCreate(input: CreateGroupInput, creatorId: string): {
    name: string;
    currency: CurrencyCode;
    memberIds: string[];
  } {
    const name = assertNonEmpty(input.name, "group name");
    const currency = assertCurrency(input.currency);
    const unique = Array.from(new Set([creatorId, ...(input.memberIds ?? [])])).filter(
      (id) => typeof id === "string" && id.trim().length > 0,
    );
    if (unique.length === 0) {
      throw new ValidationError("group must have at least one member");
    }
    return { name, currency, memberIds: unique };
  }
}
