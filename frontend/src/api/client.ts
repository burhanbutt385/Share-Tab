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

async function request<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, { ...init, headers });
  if (res.status === 204) return undefined as T;

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request<{ status: string; storageMode: string }>("/api/health", null),

  register: (body: { name: string; email: string; password: string }) =>
    request<{ token: string; user: PublicUser }>("/api/auth/register", null, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: PublicUser }>("/api/auth/login", null, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  seedDemo: () =>
    request<{ token: string; user: PublicUser }>("/api/demo/seed", null, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  me: (token: string) => request<{ user: PublicUser }>("/api/auth/me", token),
  listUsers: (token: string) => request<{ users: PublicUser[] }>("/api/users", token),
  listCategories: (token: string) => request<{ categories: Category[] }>("/api/categories", token),

  listSubscriptions: (token: string) =>
    request<{ subscriptions: Subscription[]; summaries: SpendSummary[] }>("/api/subscriptions", token),

  createSubscription: (
    token: string,
    body: {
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
    },
  ) =>
    request<{ subscription: Subscription }>("/api/subscriptions", token, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateSubscription: (token: string, id: string, patch: Partial<Subscription>) =>
    request<{ subscription: Subscription }>(`/api/subscriptions/${id}`, token, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  deleteSubscription: (token: string, id: string) =>
    request<void>(`/api/subscriptions/${id}`, token, { method: "DELETE" }),

  processDueSubscriptions: (token: string) =>
    request<{ generatedExpenses: Expense[]; asOfDate: string }>(
      "/api/subscriptions/process-due",
      token,
      { method: "POST", body: JSON.stringify({}) },
    ),

  listGroups: (token: string) => request<{ groups: Group[] }>("/api/groups", token),

  createGroup: (token: string, body: { name: string; currency: CurrencyCode; memberIds: string[] }) =>
    request<{ group: Group }>("/api/groups", token, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  addGroupMember: (token: string, groupId: string, userId: string) =>
    request<{ group: Group }>(`/api/groups/${groupId}/members`, token, {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),

  listExpenses: (token: string, groupId: string) =>
    request<{ expenses: Expense[] }>(`/api/groups/${groupId}/expenses`, token),

  createExpense: (
    token: string,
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
    request<{ expense: Expense }>(`/api/groups/${groupId}/expenses`, token, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getBalances: (token: string, groupId: string) =>
    request<GroupBalanceReport>(`/api/groups/${groupId}/balances`, token),

  listSettlements: (token: string, groupId: string) =>
    request<{ settlements: Settlement[] }>(`/api/groups/${groupId}/settlements`, token),

  recordSettlement: (
    token: string,
    groupId: string,
    body: {
      fromUserId: string;
      toUserId: string;
      amountMinor: number;
      currency: CurrencyCode;
      note?: string;
    },
  ) =>
    request<{ settlement: Settlement }>(`/api/groups/${groupId}/settlements`, token, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getDashboardReport: (token: string) =>
    request<DashboardReport>("/api/reports/dashboard", token),

  listReminders: (token: string) => request<{ reminders: Reminder[] }>("/api/reminders", token),

  checkReminders: (token: string) =>
    request<{ createdReminders: Reminder[] }>("/api/reminders/check", token, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  acknowledgeReminder: (token: string, id: string) =>
    request<{ reminder: Reminder }>(`/api/reminders/${id}/ack`, token, { method: "POST" }),

  listNotifications: (token: string) =>
    request<{ notifications: NotificationItem[] }>("/api/notifications", token),

  markNotificationRead: (token: string, id: string) =>
    request<{ notification: NotificationItem }>(`/api/notifications/${id}/read`, token, {
      method: "POST",
    }),
};
