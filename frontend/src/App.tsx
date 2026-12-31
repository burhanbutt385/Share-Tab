import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CreditCard,
  Database,
  LayoutDashboard,
  LogOut,
  PieChart,
  Scale,
  Users,
  Wallet,
} from "lucide-react";
import { api } from "./api/client";
import { AuthScreen } from "./components/AuthScreen";
import { BalancesTab } from "./components/BalancesTab";
import { DashboardTab } from "./components/DashboardTab";
import { GroupsTab } from "./components/GroupsTab";
import { ReportsTab } from "./components/ReportsTab";
import { SubscriptionsTab } from "./components/SubscriptionsTab";
import type {
  Category,
  DashboardReport,
  Group,
  NotificationItem,
  PublicUser,
  Reminder,
  SpendSummary,
  Subscription,
} from "./types";

type TabId = "dashboard" | "subscriptions" | "groups" | "balances" | "reports";

export function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("sda_token"));
  const [user, setUser] = useState<PublicUser | null>(null);
  const [storageMode, setStorageMode] = useState<string>("sqlite");
  const [tab, setTab] = useState<TabId>("dashboard");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [users, setUsers] = useState<PublicUser[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [summaries, setSummaries] = useState<SpendSummary[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    try {
      const [meRes, uRes, cRes, sRes, gRes, rRes, remRes, nRes, hRes] = await Promise.all([
        api.me(token),
        api.listUsers(token),
        api.listCategories(token),
        api.listSubscriptions(token),
        api.listGroups(token),
        api.getDashboardReport(token),
        api.listReminders(token),
        api.listNotifications(token),
        api.health(),
      ]);
      setUser(meRes.user);
      setUsers(uRes.users);
      setCategories(cRes.categories);
      setSubscriptions(sRes.subscriptions);
      setSummaries(sRes.summaries);
      setGroups(gRes.groups);
      setReport(rRes);
      setReminders(remRes.reminders);
      setNotifications(nRes.notifications);
      setStorageMode(hRes.storageMode);
      setSelectedGroupId((prev) => prev ?? gRes.groups[0]?.id ?? null);
    } catch {
      localStorage.removeItem("sda_token");
      setToken(null);
      setUser(null);
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [token, refreshAll]);

  function handleAuth(newToken: string, authedUser: PublicUser) {
    localStorage.setItem("sda_token", newToken);
    setToken(newToken);
    setUser(authedUser);
  }

  function handleLogout() {
    localStorage.removeItem("sda_token");
    setToken(null);
    setUser(null);
  }

  if (!token || !user) {
    return <AuthScreen onAuthenticated={handleAuth} />;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "subscriptions", label: "Subscriptions", icon: CreditCard },
    { id: "groups", label: "Groups & Splits", icon: Users },
    { id: "balances", label: "Balances & Settle", icon: Scale },
    { id: "reports", label: "Reports & Alerts", icon: PieChart },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-tight">SubSplit Tracker</div>
              <div className="text-[11px] text-slate-500">3-Tier Layered Architecture</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
              <Database className="w-3.5 h-3.5 text-indigo-600" />
              Adapter: {storageMode}
            </span>
            <button
              type="button"
              onClick={() => setTab("reports")}
              className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 px-1.5 py-0.2 bg-rose-600 text-white text-[10px] font-bold rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>
            <span className="text-sm font-medium text-slate-700 hidden sm:inline">{user.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-sm text-slate-700"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        <nav className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition whitespace-nowrap ${
                tab === id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 py-6 flex-1">
        {toast && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {toast}
          </div>
        )}

        {tab === "dashboard" && (
          <DashboardTab
            report={report}
            busy={busy}
            onProcessDue={async () => {
              const res = await api.processDueSubscriptions(token);
              showToast(`Processed due shared subscriptions: ${res.generatedExpenses.length} created.`);
              await refreshAll();
            }}
            onCheckReminders={async () => {
              const res = await api.checkReminders(token);
              showToast(`Checked renewal reminders: ${res.createdReminders.length} new.`);
              await refreshAll();
            }}
          />
        )}

        {tab === "subscriptions" && (
          <SubscriptionsTab
            token={token}
            currentUser={user}
            subscriptions={subscriptions}
            summaries={summaries}
            categories={categories}
            groups={groups}
            onRefresh={refreshAll}
            onMessage={showToast}
          />
        )}

        {tab === "groups" && (
          <GroupsTab
            token={token}
            currentUser={user}
            users={users}
            groups={groups}
            categories={categories}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
            onRefresh={refreshAll}
            onMessage={showToast}
          />
        )}

        {tab === "balances" && (
          <BalancesTab
            token={token}
            users={users}
            groups={groups}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
            onRefresh={refreshAll}
            onMessage={showToast}
          />
        )}

        {tab === "reports" && (
          <ReportsTab
            token={token}
            report={report}
            reminders={reminders}
            notifications={notifications}
            onRefresh={refreshAll}
          />
        )}
      </main>
    </div>
  );
}
export default App;
