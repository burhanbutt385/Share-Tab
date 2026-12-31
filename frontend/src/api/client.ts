import type {
  BillingCycle,
  Category,
  CurrencyCode,
  DashboardReport,
  Expense,
  Group,
  GroupBalanceReport,
  NotificationItem,
  PublicUser,
  Reminder,
  Settlement,
  SpendSummary,
  SplitInput,
  SplitType,
  Subscription,
} from "../types";

/**
 * Pure presentation HTTP client using HttpOnly cookie sessions (credentials: "include").
 * Never touches localStorage for auth tokens.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 204) return undefined as T;

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () =>
    request<{ status: string; storageMode: string; demoEnabled: boolean }>("/api/health"),

  register: (body: { name: string; email: string; password: string }) =>
    request<{ user: PublicUser }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ user: PublicUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  logout: () => request<void>("/api/auth/logout", { method: "POST" }),

  seedDemo: () =>
    request<{ user: PublicUser }>("/api/demo/seed", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  me: () => request<{ user: PublicUser }>("/api/auth/me"),

  lookupUserByEmail: (email: string) =>
    request<{ user: PublicUser }>(`/api/users/lookup?email=${encodeURIComponent(email)}`),

  listCategories: () => request<{ categories: Category[] }>("/api/categories"),

  listSubscriptions: () =>
    request<{ subscriptions: Subscription[]; summaries: SpendSummary[] }>("/api/subscriptions"),

  createSubscription: (body: {
    name: string;
    amountMinor: number;
    currency: CurrencyCode;
    billingCycle: BillingCycle;
    nextDueDate: string;
    categoryId: string;
    reminderDaysBefore: number;
    groupId?: string | null;
    payerUserId?: string | null;
    splitType?: SplitType | null;
    splitInputs?: SplitInput[] | null;
  }) =>
    request<{ subscription: Subscription }>("/api/subscriptions", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateSubscription: (id: string, patch: Partial<Subscription>) =>
    request<{ subscription: Subscription }>(`/api/subscriptions/${id}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  deleteSubscription: (id: string) =>
    request<void>(`/api/subscriptions/${id}`, { method: "DELETE" }),

  processDueSubscriptions: () =>
    request<{ generatedExpenses: Expense[]; asOfDate: string }>("/api/subscriptions/process-due", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  listGroups: () => request<{ groups: Group[]; members: PublicUser[] }>("/api/groups"),

  createGroup: (body: { name: string; currency: CurrencyCode; memberIds: string[] }) =>
    request<{ group: Group; members: PublicUser[] }>("/api/groups", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  addGroupMemberByEmail: (groupId: string, email: string) =>
    request<{ group: Group; members: PublicUser[] }>(`/api/groups/${groupId}/members`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  listExpenses: (groupId: string) =>
    request<{ expenses: Expense[] }>(`/api/groups/${groupId}/expenses`),

  createExpense: (
    groupId: string,
    body: {
      paidByUserId: string;
      description: string;
      amountMinor: number;
      currency: CurrencyCode;
      categoryId: string;
      splitType: SplitType;
      expenseDate: string;
      splitInputs: SplitInput[];
    },
  ) =>
    request<{ expense: Expense }>(`/api/groups/${groupId}/expenses`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getBalances: (groupId: string) =>
    request<GroupBalanceReport>(`/api/groups/${groupId}/balances`),

  listSettlements: (groupId: string) =>
    request<{ settlements: Settlement[] }>(`/api/groups/${groupId}/settlements`),

  recordSettlement: (
    groupId: string,
    body: {
      fromUserId: string;
      toUserId: string;
      amountMinor: number;
      currency: CurrencyCode;
      note?: string;
    },
  ) =>
    request<{ settlement: Settlement }>(`/api/groups/${groupId}/settlements`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getDashboardReport: () => request<DashboardReport>("/api/reports/dashboard"),

  listReminders: () => request<{ reminders: Reminder[] }>("/api/reminders"),

  checkReminders: () =>
    request<{ createdReminders: Reminder[] }>("/api/reminders/check", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  acknowledgeReminder: (id: string) =>
    request<{ reminder: Reminder }>(`/api/reminders/${id}/ack`, { method: "POST" }),

  listNotifications: () => request<{ notifications: NotificationItem[] }>("/api/notifications"),

  markNotificationRead: (id: string) =>
    request<{ notification: NotificationItem }>(`/api/notifications/${id}/read`, {
      method: "POST",
    }),
};
