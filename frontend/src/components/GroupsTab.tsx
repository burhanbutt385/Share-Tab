import { useEffect, useState, type FormEvent } from "react";
import { Plus, Receipt, UserPlus, Users } from "lucide-react";
import { api } from "../api/client";
import {
  formatMoney,
  majorToMinor,
  todayLocalIso,
  type Category,
  type CurrencyCode,
  type Expense,
  type Group,
  type PublicUser,
  type SplitInput,
  type SplitType,
} from "../types";

interface GroupsTabProps {
  currentUser: PublicUser;
  members: PublicUser[];
  groups: Group[];
  categories: Category[];
  selectedGroupId: string | null;
  onSelectGroup: (groupId: string) => void;
  onRefresh: () => Promise<void>;
  onMessage: (msg: string) => void;
}

export function GroupsTab({
  currentUser,
  members,
  groups,
  categories,
  selectedGroupId,
  onSelectGroup,
  onRefresh,
  onMessage,
}: GroupsTabProps) {
  const [groupName, setGroupName] = useState("");
  const [groupCurrency, setGroupCurrency] = useState<CurrencyCode>("USD");
  const [inviteEmail, setInviteEmail] = useState("");

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("100.00");
  const [paidByUserId, setPaidByUserId] = useState(currentUser.id);
  const [categoryId, setCategoryId] = useState("cat-food");
  const [splitType, setSplitType] = useState<SplitType>("EQUAL");
  const [splitValues, setSplitValues] = useState<Record<string, string>>({});
  const [includedUsers, setIncludedUsers] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const userNames = new Map<string, string>([[currentUser.id, currentUser.name]]);
  for (const m of members) userNames.set(m.id, m.name);

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null;

  useEffect(() => {
    if (!activeGroup) {
      setExpenses([]);
      return;
    }
    const defaults: Record<string, boolean> = {};
    const vals: Record<string, string> = {};
    for (const id of activeGroup.memberIds) {
      defaults[id] = true;
      vals[id] = splitType === "SHARES" ? "1" : "";
    }
    setIncludedUsers(defaults);
    setSplitValues(vals);
    setPaidByUserId(
      activeGroup.memberIds.includes(currentUser.id) ? currentUser.id : activeGroup.memberIds[0],
    );

    api.listExpenses(activeGroup.id).then((res) => setExpenses(res.expenses)).catch(() => {});
  }, [activeGroup?.id, activeGroup?.memberIds.length, currentUser.id]);

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.createGroup({
        name: groupName,
        currency: groupCurrency,
        memberIds: [currentUser.id],
      });
      setGroupName("");
      onSelectGroup(res.group.id);
      onMessage(`Group "${res.group.name}" created. Add teammates by email below.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group");
    }
  }

  async function handleInviteByEmail(e: FormEvent) {
    e.preventDefault();
    if (!activeGroup) return;
    setError(null);
    try {
      await api.addGroupMemberByEmail(activeGroup.id, inviteEmail);
      setInviteEmail("");
      onMessage("Member added to group.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add member");
    }
  }

  async function handleCreateExpense(e: FormEvent) {
    e.preventDefault();
    if (!activeGroup) return;
    setError(null);

    const participantIds = activeGroup.memberIds.filter((id) => includedUsers[id]);
    const splitInputs: SplitInput[] = participantIds.map((userId) => {
      const raw = splitValues[userId] ?? "0";
      if (splitType === "EQUAL") return { userId };
      if (splitType === "PERCENTAGE") return { userId, value: Math.round(Number.parseFloat(raw) * 100) };
      if (splitType === "EXACT") return { userId, value: majorToMinor(raw) };
      return { userId, value: Math.round(Number.parseInt(raw || "1", 10)) };
    });

    try {
      await api.createExpense(activeGroup.id, {
        paidByUserId,
        description,
        amountMinor: majorToMinor(amount),
        currency: activeGroup.currency,
        categoryId,
        splitType,
        expenseDate: todayLocalIso(),
        splitInputs,
      });
      setDescription("");
      onMessage(`Expense split using ${splitType} strategy.`);
      const res = await api.listExpenses(activeGroup.id);
      setExpenses(res.expenses);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create expense");
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-indigo-600" />
            Your Groups
          </h3>
          <div className="space-y-2">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGroup(g.id)}
                className={`w-full text-left p-3 rounded-lg border transition ${
                  activeGroup?.id === g.id
                    ? "bg-indigo-50 border-indigo-400 text-indigo-900"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="font-medium">{g.name}</div>
                <div className="text-xs text-slate-500">
                  {g.memberIds.length} members · {g.currency}
                </div>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreateGroup} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            New Group
          </h3>
          <input
            type="text"
            required
            placeholder="Group name (e.g. Trip to Murree)"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={groupCurrency}
            onChange={(e) => setGroupCurrency(e.target.value as CurrencyCode)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="USD">USD</option>
            <option value="PKR">PKR</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
          <button
            type="submit"
            className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg"
          >
            Create Group
          </button>
        </form>

        {activeGroup && (
          <form onSubmit={handleInviteByEmail} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-emerald-600" />
              Add Member to {activeGroup.name}
            </h3>
            <input
              type="email"
              required
              placeholder="Registered user's exact email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg"
            >
              Add Member by Email
            </button>
          </form>
        )}
      </div>

      <div className="lg:col-span-2 space-y-6">
        {activeGroup ? (
          <>
            <form
              onSubmit={handleCreateExpense}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-indigo-600" />
                  Split Expense in {activeGroup.name}
                </h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                  Strategy Pattern: {splitType}
                </span>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Description (e.g. Dinner, Electricity Bill)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <select
                  value={paidByUserId}
                  onChange={(e) => setPaidByUserId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {activeGroup.memberIds.map((id) => (
                    <option key={id} value={id}>
                      Paid by: {userNames.get(id) ?? id}
                    </option>
                  ))}
                </select>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {(["EQUAL", "PERCENTAGE", "EXACT", "SHARES"] as SplitType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSplitType(mode)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition ${
                      splitType === mode
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="text-xs font-medium text-slate-600">
                  Participants{" "}
                  {splitType === "PERCENTAGE" && "(enter % totaling 100)"}
                  {splitType === "EXACT" && `(enter exact ${activeGroup.currency} totaling ${amount})`}
                  {splitType === "SHARES" && "(enter integer share weights, e.g. 2, 1, 1)"}
                </div>
                {activeGroup.memberIds.map((id) => (
                  <div key={id} className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        checked={Boolean(includedUsers[id])}
                        onChange={(e) =>
                          setIncludedUsers({ ...includedUsers, [id]: e.target.checked })
                        }
                      />
                      {userNames.get(id) ?? id}
                    </label>
                    {splitType !== "EQUAL" && includedUsers[id] && (
                      <input
                        type="number"
                        step={splitType === "SHARES" ? "1" : "0.01"}
                        min="0"
                        required
                        placeholder={
                          splitType === "PERCENTAGE"
                            ? "e.g. 50"
                            : splitType === "EXACT"
                              ? "0.00"
                              : "1"
                        }
                        value={splitValues[id] ?? ""}
                        onChange={(e) => setSplitValues({ ...splitValues, [id]: e.target.value })}
                        className="w-28 px-2.5 py-1 border border-slate-300 rounded-md text-sm bg-white"
                      />
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg"
              >
                Record Split Expense
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900 mb-3">Group Expense Ledger</h3>
              {expenses.length === 0 ? (
                <p className="text-sm text-slate-500">No expenses in this group yet.</p>
              ) : (
                <div className="space-y-3">
                  {expenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium text-slate-900">{exp.description}</span>
                          <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            {exp.splitType}
                          </span>
                          {exp.subscriptionId && (
                            <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                              Auto-Billed
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-slate-900">
                          {formatMoney(exp.amountMinor, exp.currency)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Paid by <strong>{userNames.get(exp.paidByUserId) ?? exp.paidByUserId}</strong> on{" "}
                        {exp.expenseDate}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {exp.splits.map((s) => (
                          <span
                            key={s.userId}
                            className="text-xs px-2 py-1 rounded bg-white border border-slate-200 text-slate-700"
                          >
                            {userNames.get(s.userId) ?? s.userId}:{" "}
                            <strong>{formatMoney(s.amountMinor, exp.currency)}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            Create or select a group to split expenses.
          </div>
        )}
      </div>
    </div>
  );
}
