import {
  SplitType,
  ValidationError,
  type CurrencyCode,
  type Group,
  type SplitInput,
} from "../models/index.js";
import { assertCurrency, assertIsoDate, assertNonEmpty, assertPositiveInt } from "./ValidationHelpers.js";

const VALID_SPLIT_TYPES = new Set<string>(Object.values(SplitType));

export interface CreateExpensePayload {
  groupId: string;
  paidByUserId: string;
  description: string;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  splitType: SplitType;
  expenseDate: string;
  splitInputs: SplitInput[];
  subscriptionId?: string | null;
  billingPeriodKey?: string | null;
}

export class ExpenseValidator {
  validate(payload: CreateExpensePayload, group: Group): void {
    assertNonEmpty(payload.description, "description");
    assertPositiveInt(payload.amountMinor, "amountMinor");
    assertCurrency(payload.currency);
    if (payload.currency !== group.currency) {
      throw new ValidationError(
        `Expense currency (${payload.currency}) must match group currency (${group.currency})`,
      );
    }
    assertNonEmpty(payload.categoryId, "categoryId");
    assertIsoDate(payload.expenseDate, "expenseDate");

    if (!VALID_SPLIT_TYPES.has(payload.splitType)) {
      throw new ValidationError("splitType must be EQUAL, PERCENTAGE, EXACT, or SHARES");
    }
    if (!group.memberIds.includes(payload.paidByUserId)) {
      throw new ValidationError("paidByUserId must be a member of the group");
    }
    if (!Array.isArray(payload.splitInputs) || payload.splitInputs.length === 0) {
      throw new ValidationError("splitInputs must include at least one participant");
    }

    const seen = new Set<string>();
    for (const entry of payload.splitInputs) {
      if (!group.memberIds.includes(entry.userId)) {
        throw new ValidationError(`Split participant ${entry.userId} is not a member of the group`);
      }
      if (seen.has(entry.userId)) {
        throw new ValidationError(`Duplicate split participant: ${entry.userId}`);
      }
      seen.add(entry.userId);
    }
  }
}
