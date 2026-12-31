import {
  BillingCycle,
  SplitType,
  ValidationError,
  type CurrencyCode,
  type Group,
  type SplitInput,
} from "../models/index.js";
import {
  assertCurrency,
  assertIsoDate,
  assertNonEmpty,
  assertNonNegativeInt,
  assertPositiveInt,
} from "./ValidationHelpers.js";

const VALID_CYCLES = new Set<string>(Object.values(BillingCycle));
const VALID_SPLIT_TYPES = new Set<string>(Object.values(SplitType));

export interface SubscriptionPayload {
  name: string;
  amountMinor: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  nextDueDate: string;
  categoryId: string;
  reminderDaysBefore?: number;
  active?: boolean;
  groupId?: string | null;
  payerUserId?: string | null;
  splitType?: SplitType | null;
  splitInputs?: SplitInput[] | null;
}

export class SubscriptionValidator {
  validate(payload: SubscriptionPayload, linkedGroup: Group | null): void {
    assertNonEmpty(payload.name, "subscription name");
    assertPositiveInt(payload.amountMinor, "amountMinor");
    assertCurrency(payload.currency);
    if (!VALID_CYCLES.has(payload.billingCycle)) {
      throw new ValidationError("billingCycle must be WEEKLY, MONTHLY, or YEARLY");
    }
    assertIsoDate(payload.nextDueDate, "nextDueDate");
    assertNonEmpty(payload.categoryId, "categoryId");

    const reminderDays = payload.reminderDaysBefore ?? 3;
    assertNonNegativeInt(reminderDays, "reminderDaysBefore");
    if (reminderDays > 90) {
      throw new ValidationError("reminderDaysBefore cannot exceed 90");
    }

    if (payload.groupId) {
      if (!linkedGroup) {
        throw new ValidationError("Linked group does not exist");
      }
      if (payload.currency !== linkedGroup.currency) {
        throw new ValidationError(
          `Shared subscription currency (${payload.currency}) must match group currency (${linkedGroup.currency})`,
        );
      }
      if (!payload.payerUserId || !linkedGroup.memberIds.includes(payload.payerUserId)) {
        throw new ValidationError("payerUserId must be a member of the linked group");
      }
      if (!payload.splitType || !VALID_SPLIT_TYPES.has(payload.splitType)) {
        throw new ValidationError("Shared subscription requires a valid splitType");
      }
      if (payload.splitInputs && payload.splitInputs.length > 0) {
        for (const item of payload.splitInputs) {
          if (!linkedGroup.memberIds.includes(item.userId)) {
            throw new ValidationError(`Participant ${item.userId} is not a member of the linked group`);
          }
        }
      }
    }
  }
}
