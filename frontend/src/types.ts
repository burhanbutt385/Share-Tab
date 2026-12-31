export type BillingCycle = "WEEKLY" | "MONTHLY" | "YEARLY";
export type SplitType = "EQUAL" | "PERCENTAGE" | "EXACT" | "SHARES";
export type CurrencyCode = "USD" | "PKR" | "EUR" | "GBP";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  userId: string | null;
}

export interface SplitInput {
  userId: string;
  value?: number;
}

export interface Split {
  userId: string;
  amountMinor: number;
}

export interface Group {
  id: string;
  name: string;
  currency: CurrencyCode;
  createdBy: string;
  memberIds: string[];
  createdAt: string;
}

export interface Subscription {
  id: string;
  userId: string;
  name: string;
  amountMinor: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  nextDueDate: string;
  categoryId: string;
  reminderDaysBefore: number;
  active: boolean;
  groupId: string | null;
  payerUserId: string | null;
  splitType: SplitType | null;
  splitInputs: SplitInput[] | null;
  createdAt: string;
}

export interface SpendSummary {
  currency: CurrencyCode;
  monthlyMinor: number;
  yearlyMinor: number;
  activeCount: number;
}

export interface Expense {
  id: string;
  groupId: string;
  paidByUserId: string;
  description: string;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  splitType: SplitType;
  expenseDate: string;
  subscriptionId: string | null;
  billingPeriodKey: string | null;
  splits: Split[];
  createdAt: string;
}

export interface SimplifiedTransfer {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

export interface GroupBalanceReport {
  groupId: string;
  currency: CurrencyCode;
  netBalances: Array<{ userId: string; netMinor: number }>;
  rawDebts: SimplifiedTransfer[];
  simplifiedDebts: SimplifiedTransfer[];
}

export interface Settlement {
  id: string;
  groupId: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  currency: CurrencyCode;
  settledAt: string;
  note: string | null;
}

export interface Reminder {
  id: string;
  subscriptionId: string;
  userId: string;
  dueDate: string;
  message: string;
  acknowledged: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface DashboardReport {
  asOfDate: string;
  subscriptionSummaries: SpendSummary[];
  spendingByCategory: Array<{
    categoryId: string;
    categoryName: string;
    currency: CurrencyCode;
    subscriptionMonthlyMinor: number;
    groupExpenseShareMinor: number;
    totalMinor: number;
  }>;
  upcomingBills: Array<{
    subscription: Subscription;
    daysUntilDue: number;
  }>;
  outstandingBalances: Array<{
    groupId: string;
    groupName: string;
    currency: CurrencyCode;
    userNetMinor: number;
  }>;
}

export function formatMoney(amountMinor: number, currency: CurrencyCode): string {
  const sign = amountMinor < 0 ? "-" : "";
  return `${sign}${currency} ${(Math.abs(amountMinor) / 100).toFixed(2)}`;
}

export function majorToMinor(raw: string): number {
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

/** Local timezone YYYY-MM-DD (avoids UTC midnight date drift in UTC+5 etc.) */
export function todayLocalIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
