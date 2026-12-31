import { Bell, Check, PieChart } from "lucide-react";
import { api } from "../api/client";
import { formatMoney, type DashboardReport, type NotificationItem, type Reminder } from "../types";

interface ReportsTabProps {
  token: string;
  report: DashboardReport | null;
  reminders: Reminder[];
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
}

export function ReportsTab({
  token,
  report,
  reminders,
  notifications,
  onRefresh,
}: ReportsTabProps) {
  async function ackReminder(id: string) {
    await api.acknowledgeReminder(token, id);
    await onRefresh();
  }

  async function markRead(id: string) {
    await api.markNotificationRead(token, id);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2 mb-4">
          <PieChart className="w-5 h-5 text-indigo-600" />
          Spending by Category
        </h2>
        {!report || report.spendingByCategory.length === 0 ? (
          <p className="text-sm text-slate-500">No spending data recorded yet.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Subscriptions (Monthly Est.)</th>
                <th className="py-2.5 px-3">Shared Expense Share</th>
                <th className="py-2.5 px-3 text-right">Combined Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.spendingByCategory.map((row) => (
                <tr key={`${row.categoryId}-${row.currency}`}>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{row.categoryName}</td>
                  <td className="py-2.5 px-3">
                    {formatMoney(row.subscriptionMonthlyMinor, row.currency)}
                  </td>
                  <td className="py-2.5 px-3">
                    {formatMoney(row.groupExpenseShareMinor, row.currency)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold">
                    {formatMoney(row.totalMinor, row.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-3">Renewal Reminders</h3>
          {reminders.length === 0 ? (
            <p className="text-sm text-slate-500">No active reminders.</p>
          ) : (
            <ul className="space-y-2">
              {reminders.map((r) => (
                <li
                  key={r.id}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-sm ${
                    r.acknowledged
                      ? "bg-slate-50 border-slate-200 text-slate-500"
                      : "bg-amber-50 border-amber-200 text-amber-900"
                  }`}
                >
                  <span>{r.message}</span>
                  {!r.acknowledged && (
                    <button
                      type="button"
                      onClick={() => ackReminder(r.id)}
                      className="px-2.5 py-1 bg-amber-600 text-white rounded-md text-xs font-medium shrink-0"
                    >
                      Ack
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-indigo-600" />
            Observer Notifications Feed
          </h3>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications yet.</p>
          ) : (
            <ul className="space-y-2">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-sm ${
                    n.read
                      ? "bg-slate-50 border-slate-200 text-slate-500"
                      : "bg-indigo-50 border-indigo-200 text-indigo-950"
                  }`}
                >
                  <div>
                    <div className="text-[11px] uppercase tracking-wide font-semibold opacity-70">
                      {n.type}
                    </div>
                    <div>{n.message}</div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="p-1.5 bg-indigo-600 text-white rounded-md shrink-0"
                      title="Mark read"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
