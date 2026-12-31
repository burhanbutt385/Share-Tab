import { Bell, CalendarClock, RefreshCw, TrendingUp, Users } from "lucide-react";
import { formatMoney, type DashboardReport } from "../types";

interface DashboardTabProps {
  report: DashboardReport | null;
  onProcessDue: () => Promise<void>;
  onCheckReminders: () => Promise<void>;
  busy: boolean;
}

export function DashboardTab({ report, onProcessDue, onCheckReminders, busy }: DashboardTabProps) {
  if (!report) {
    return <div className="p-8 text-center text-slate-500">Loading dashboard summary...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Overview Dashboard</h2>
          <p className="text-sm text-slate-500">Snapshot as of {report.asOfDate}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onProcessDue}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" />
            Run Shared Billing Cycle
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onCheckReminders}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-slate-800 hover:bg-slate-900 text-white disabled:opacity-50"
          >
            <Bell className="w-4 h-4" />
            Check Renewal Reminders
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {report.subscriptionSummaries.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-5 col-span-3 text-slate-500 text-sm">
            No active subscriptions yet. Add one in the Subscriptions tab.
          </div>
        ) : (
          report.subscriptionSummaries.map((s) => (
            <div key={s.currency} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-sm mb-2">
                <span>Monthly Subscriptions ({s.currency})</span>
                <TrendingUp className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {formatMoney(s.monthlyMinor, s.currency)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Yearly est: {formatMoney(s.yearlyMinor, s.currency)} · {s.activeCount} active
              </div>
            </div>
          ))
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-slate-900">Upcoming Bills (Next 30 Days)</h3>
          </div>
          {report.upcomingBills.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming renewals in the next 30 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {report.upcomingBills.map(({ subscription, daysUntilDue }) => (
                <li key={subscription.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-slate-900 flex items-center gap-2">
                      {subscription.name}
                      {subscription.groupId && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          Shared
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      Due {subscription.nextDueDate} ({daysUntilDue === 0 ? "today" : `in ${daysUntilDue}d`})
                    </div>
                  </div>
                  <div className="font-semibold text-slate-900">
                    {formatMoney(subscription.amountMinor, subscription.currency)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-emerald-600" />
            <h3 className="font-semibold text-slate-900">Outstanding Group Balances</h3>
          </div>
          {report.outstandingBalances.length === 0 ? (
            <p className="text-sm text-slate-500">Join or create a group to track shared balances.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {report.outstandingBalances.map((b) => (
                <li key={b.groupId} className="py-3 flex items-center justify-between">
                  <span className="font-medium text-slate-900">{b.groupName}</span>
                  <span
                    className={`font-semibold text-sm ${
                      b.userNetMinor > 0
                        ? "text-emerald-600"
                        : b.userNetMinor < 0
                          ? "text-rose-600"
                          : "text-slate-500"
                    }`}
                  >
                    {b.userNetMinor > 0
                      ? `Owed ${formatMoney(b.userNetMinor, b.currency)}`
                      : b.userNetMinor < 0
                        ? `You owe ${formatMoney(-b.userNetMinor, b.currency)}`
                        : "Settled up"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
