import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Shuffle } from "lucide-react";
import { api } from "../api/client";
import {
  formatMoney,
  type Group,
  type GroupBalanceReport,
  type PublicUser,
  type Settlement,
  type SimplifiedTransfer,
} from "../types";

interface BalancesTabProps {
  token: string;
  users: PublicUser[];
  groups: Group[];
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string) => void;
  onRefresh: () => Promise<void>;
  onMessage: (msg: string) => void;
}

export function BalancesTab({
  token,
  users,
  groups,
  selectedGroupId,
  onSelectGroup,
  onRefresh,
  onMessage,
}: BalancesTabProps) {
  const [report, setReport] = useState<GroupBalanceReport | null>(null);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [showSimplified, setShowSimplified] = useState(true);

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null;
  const userNames = new Map(users.map((u) => [u.id, u.name]));

  async function loadBalances(groupId: string) {
    const [bal, set] = await Promise.all([
      api.getBalances(token, groupId),
      api.listSettlements(token, groupId),
    ]);
    setReport(bal);
    setSettlements(set.settlements);
  }

  useEffect(() => {
    if (activeGroup) {
      loadBalances(activeGroup.id).catch(() => {});
    }
  }, [activeGroup?.id, token]);

  async function handleSettle(t: SimplifiedTransfer) {
    if (!activeGroup || !report) return;
    await api.recordSettlement(token, activeGroup.id, {
      fromUserId: t.fromUserId,
      toUserId: t.toUserId,
      amountMinor: t.amountMinor,
      currency: report.currency,
      note: "Settled via simplified debt suggestion",
    });
    onMessage("Settlement recorded and balances updated.");
    await loadBalances(activeGroup.id);
    await onRefresh();
  }

  if (!activeGroup || !report) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        Select or create a group to inspect balances and debt simplification.
      </div>
    );
  }

  const displayedDebts = showSimplified ? report.simplifiedDebts : report.rawDebts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900">Balances &amp; Debt Simplification</h2>
          <select
            value={activeGroup.id}
            onChange={(e) => onSelectGroup(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowSimplified(!showSimplified)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-800 text-sm font-medium"
        >
          <Shuffle className="w-4 h-4" />
          {showSimplified
            ? `Showing Simplified (${report.simplifiedDebts.length} transfer vs ${report.rawDebts.length} raw)`
            : `Showing Raw Who-Owes-Whom (${report.rawDebts.length})`}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {report.netBalances.map((b) => (
          <div key={b.userId} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-sm text-slate-500">{userNames.get(b.userId) ?? b.userId}</div>
            <div
              className={`text-xl font-bold mt-1 ${
                b.netMinor > 0
                  ? "text-emerald-600"
                  : b.netMinor < 0
                    ? "text-rose-600"
                    : "text-slate-600"
              }`}
            >
              {b.netMinor > 0
                ? `+${formatMoney(b.netMinor, report.currency)}`
                : formatMoney(b.netMinor, report.currency)}
            </div>
            <div className="text-xs text-slate-400">
              {b.netMinor > 0 ? "Is owed" : b.netMinor < 0 ? "Owes group" : "All settled"}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="font-semibold text-slate-900 mb-3">
          {showSimplified ? "Recommended Minimum Transfers" : "Raw Pairwise Debts"}
        </h3>
        {displayedDebts.length === 0 ? (
          <p className="text-sm text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Everyone in {activeGroup.name} is completely settled!
          </p>
        ) : (
          <div className="space-y-3">
            {displayedDebts.map((t, idx) => (
              <div
                key={`${t.fromUserId}-${t.toUserId}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200"
              >
                <div className="flex items-center gap-2 text-sm">
                  <strong className="text-rose-700">
                    {userNames.get(t.fromUserId) ?? t.fromUserId}
                  </strong>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                  <strong className="text-emerald-700">
                    {userNames.get(t.toUserId) ?? t.toUserId}
                  </strong>
                  <span className="ml-2 font-bold text-slate-900">
                    {formatMoney(t.amountMinor, report.currency)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSettle(t)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg"
                >
                  Record Settlement
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="font-semibold text-slate-900 mb-3">Settlement History</h3>
        {settlements.length === 0 ? (
          <p className="text-sm text-slate-500">No settlements recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {settlements.map((s) => (
              <li key={s.id} className="py-2.5 flex items-center justify-between">
                <span>
                  <strong>{userNames.get(s.fromUserId) ?? s.fromUserId}</strong> paid{" "}
                  <strong>{userNames.get(s.toUserId) ?? s.toUserId}</strong>
                  {s.note && <span className="text-slate-400 ml-2">({s.note})</span>}
                </span>
                <span className="font-semibold text-emerald-700">
                  {formatMoney(s.amountMinor, s.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
