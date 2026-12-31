export enum BillingCycle {
  WEEKLY = "WEEKLY",
  MONTHLY = "MONTHLY",
  YEARLY = "YEARLY",
}

export enum SplitType {
  EQUAL = "EQUAL",
  PERCENTAGE = "PERCENTAGE",
  EXACT = "EXACT",
  SHARES = "SHARES",
}

export type CurrencyCode = "USD" | "PKR" | "EUR" | "GBP";

export enum NotificationType {
  RENEWAL_REMINDER = "RENEWAL_REMINDER",
  SHARED_SUBSCRIPTION_BILLED = "SHARED_SUBSCRIPTION_BILLED",
  EXPENSE_CREATED = "EXPENSE_CREATED",
  SETTLEMENT_RECORDED = "SETTLEMENT_RECORDED",
}

export interface SplitInput {
  userId: string;
  /** Percentage in basis points (10000 = 100.00%), exact minor units, or positive share weight */
  value?: number;
}
