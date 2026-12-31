import { useState, type FormEvent } from "react";
import { Pause, Pencil, Play, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { api } from "../api/client";
import {
  formatMoney,
  majorToMinor,
  todayLocalIso,
  type BillingCycle,
  type Category,
  type CurrencyCode,
  type Group,
  type PublicUser,
  type SpendSummary,
  type SplitType,
  type Subscription,
} from "../types";

interface SubscriptionsTabProps {
  currentUser: PublicUser;
  subscriptions: Subscription[];
  summaries: SpendSummary[];
  categories: Category[];
  groups: Group[];
  onRefresh: () => Promise<void>;
  onMessage: (msg: string) => void;
}

export function SubscriptionsTab({
  currentUser,
  subscriptions,
  summaries,
  categories,
  groups,
  onRefresh,
  onMessage,
}: SubscriptionsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("15.99");
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [nextDueDate, setNextDueDate] = useState(() => todayLocalIso());
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "cat-streaming");
  const [reminderDaysBefore, setReminderDaysBefore] = useState(3);
  const [groupId, setGroupId] = useState("");
  const [splitType, setSplitType] = useState<SplitType>("EQUAL");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const catNames = new Map(categories.map((c) => [c.id, c.name]));
  const groupNames = new Map(groups.map((g) => [g.id, g.name]));

  function resetForm() {
    setEditingId(null);
    setName("");
    setAmount("15.99");
    setCurrency("USD");
    setBillingCycle("MONTHLY");
    setNextDueDate(todayLocalIso());
    setCategoryId(categories[0]?.id ?? "cat-streaming");
    setReminderDaysBefore(3);
    setGroupId("");
    setSplitType("EQUAL");
    setError(null);
  }

  function startEdit(sub: Subscription) {
    setEditingId(sub.id);
    setName(sub.name);
    setAmount((sub.amountMinor / 100).toFixed(2));
    setCurrency(sub.currency);
    setBillingCycle(sub.billingCycle);
    setNextDueDate(sub.nextDueDate);
    setCategoryId(sub.categoryId);
    setReminderDaysBefore(sub.reminderDaysBefore);
    setGroupId(sub.groupId ?? "");
    setSplitType(sub.splitType ?? "EQUAL");
    setError(null);
  }

  function handleGroupChange(newGroupId: string) {
    setGroupId(newGroupId);
    const linked = groups.find((g) => g.id === newGroupId);
    if (linked) {
      // Keep shared subscription currency matched with its linked group currency
      setCurrency(linked.currency);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const linkedGroup = groups.find((g) => g.id === groupId);
      const payload = {
        name,
        amountMinor: majorToMinor(amount),
        currency: linkedGroup ? linkedGroup.currency : currency,
        billingCycle,
        nextDueDate,
        categoryId: categoryId || "cat-general",
        reminderDaysBefore,
        groupId: linkedGroup ? linkedGroup.id : null,
        payerUserId: linkedGroup ? currentUser.id : null,
        splitType: linkedGroup ? splitType : null,
        splitInputs: linkedGroup
          ? linkedGroup.memberIds.map((userId) => ({ userId }))
          : null,
      };

      if (editingId) {
        await api.updateSubscription(editingId, payload);
        onMessage("Subscription updated.");
      } else {
        await api.createSubscription(payload);
        onMessage("Subscription added.");
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save subscription");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(sub: Subscription) {
    await api.updateSubscription(sub.id, { active: !sub.active });
    await onRefresh();
  }

  async function handleDelete(id: string) {
    await api.deleteSubscription(id);
    if (editingId === id) resetForm();
    onMessage("Subscription deleted.");
    await onRefresh();
  }

  async function handleRunBilling() {
    const res = await api.processDueSubscriptions();
    onMessage(`Processed shared billing: ${res.generatedExpenses.length} group expense(s) generated.`);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Personal &amp; Shared Subscriptions</h2>
          <p className="text-sm text-slate-500">
            Add, edit, pause, or delete plans — link a group to auto-generate cycle dues.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunBilling}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
        >
          <RefreshCw className="w-4 h-4" />
          Generate Due Shared Dues
        </button>
      </div>

      {summaries.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {summaries.map((s) => (
            <div
              key={s.currency}
              className="px-4 py-2.5 bg-indigo-50 border border-indigo-200 rounded-lg text-sm text-indigo-900"
            >
              <strong>{formatMoney(s.monthlyMinor, s.currency)}</strong>/mo ·{" "}
              <strong>{formatMoney(s.yearlyMinor, s.currency)}</strong>/yr ({s.activeCount} active)
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2">
            {editingId ? (
              <>
                <Pencil className="w-4 h-4 text-indigo-600" />
                Edit Subscription
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 text-indigo-600" />
                Add Subscription
              </>
            )}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
            >
              <X className="w-3.5 h-3.5" />
              Cancel edit
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            placeholder="Name (e.g. Netflix Family)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <div className="flex gap-2">
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <select
              value={currency}
              disabled={Boolean(groupId)}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100"
            >
              <option value="USD">USD</option>
              <option value="PKR">PKR</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </select>
          </div>
          <select
            value={billingCycle}
            onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
          </select>

          <input
            type="date"
            required
            value={nextDueDate}
            onChange={(e) => setNextDueDate(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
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
          <input
            type="number"
            min={0}
            max={90}
            value={reminderDaysBefore}
            onChange={(e) => setReminderDaysBefore(Number(e.target.value))}
            placeholder="Reminder lead days"
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />

          <select
            value={groupId}
            onChange={(e) => handleGroupChange(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="">Personal Only (Not Shared)</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                Shared with Group: {g.name} ({g.currency})
              </option>
            ))}
          </select>

          {groupId && (
            <select
              value={splitType}
              onChange={(e) => setSplitType(e.target.value as SplitType)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="EQUAL">Split Equally Across Group</option>
            </select>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg disabled:opacity-50"
          >
            {editingId ? "Update Subscription" : "Save Subscription"}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4">Service</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Cycle</th>
              <th className="py-3 px-4">Next Due</th>
              <th className="py-3 px-4">Category / Group</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subscriptions.map((sub) => (
              <tr key={sub.id} className={sub.active ? "" : "opacity-50 bg-slate-50"}>
                <td className="py-3 px-4 font-medium text-slate-900">{sub.name}</td>
                <td className="py-3 px-4 font-semibold">
                  {formatMoney(sub.amountMinor, sub.currency)}
                </td>
                <td className="py-3 px-4">
                  <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">
                    {sub.billingCycle}
                  </span>
                </td>
                <td className="py-3 px-4 text-slate-600">{sub.nextDueDate}</td>
                <td className="py-3 px-4">
                  <span className="text-slate-700">{catNames.get(sub.categoryId) ?? "General"}</span>
                  {sub.groupId && (
                    <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-indigo-100 text-indigo-700">
                      Shared: {groupNames.get(sub.groupId) ?? "Group"}
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 text-right space-x-1.5">
                  <button
                    type="button"
                    onClick={() => startEdit(sub)}
                    title="Edit"
                    className="p-1.5 rounded-md border border-indigo-200 hover:bg-indigo-50 text-indigo-600"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(sub)}
                    title={sub.active ? "Pause" : "Resume"}
                    className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-600"
                  >
                    {sub.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(sub.id)}
                    title="Delete"
                    className="p-1.5 rounded-md border border-rose-200 hover:bg-rose-50 text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {subscriptions.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No subscriptions recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
