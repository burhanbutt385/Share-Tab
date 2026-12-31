import { createContainer } from "../../src/container.js";
import { BillingCycle, SplitType } from "../../src/models/index.js";
import { BillingCycleCalculator } from "../../src/services/index.js";

describe("Shared Subscriptions, Billing Cycle Rollover & Reminders", () => {
  it("clamps month-end and leap-year dates accurately", () => {
    const calc = new BillingCycleCalculator();
    expect(calc.advanceDate("2026-01-31", BillingCycle.MONTHLY)).toBe("2026-02-28");
    expect(calc.advanceDate("2028-01-31", BillingCycle.MONTHLY)).toBe("2028-02-29");
    expect(calc.advanceDate("2028-02-29", BillingCycle.YEARLY)).toBe("2029-02-28");
    expect(calc.advanceDate("2026-12-28", BillingCycle.WEEKLY)).toBe("2027-01-04");
  });

  it("auto-generates shared subscription dues idempotently and notifies observers", async () => {
    const container = createContainer({ storageMode: "memory", enableAuditObserver: true });
    const a = await container.services.users.register({
      name: "Alice",
      email: "a@test.local",
      password: "password123",
    });
    const b = await container.services.users.register({
      name: "Bob",
      email: "b@test.local",
      password: "password123",
    });

    const group = container.services.groups.create(a.user.id, {
      name: "Flatmates",
      currency: "USD",
      memberIds: [a.user.id, b.user.id],
    });

    const sub = container.services.subscriptions.create(a.user.id, {
      name: "Netflix 4K",
      amountMinor: 2000,
      currency: "USD",
      billingCycle: BillingCycle.MONTHLY,
      nextDueDate: "2026-12-31",
      categoryId: "cat-streaming",
      reminderDaysBefore: 3,
      groupId: group.id,
      payerUserId: a.user.id,
      splitType: SplitType.EQUAL,
      splitInputs: [{ userId: a.user.id }, { userId: b.user.id }],
    });

    // Run billing on due date
    const run1 = container.services.sharedBilling.processDueSubscriptions("2026-12-31");
    expect(run1).toHaveLength(1);
    expect(run1[0].splits.map((s) => s.amountMinor)).toEqual([1000, 1000]);

    // Running again on the same date must be idempotent (0 duplicates)
    const run2 = container.services.sharedBilling.processDueSubscriptions("2026-12-31");
    expect(run2).toHaveLength(0);

    // Subscription nextDueDate advanced to next month
    const refreshed = container.services.subscriptions.getById(sub.id);
    expect(refreshed.nextDueDate).toBe("2027-01-31");

    // Observer notifications were delivered to both members
    expect(container.services.notifications.listForUser(b.user.id).length).toBeGreaterThan(0);
    expect(
      container.eventAuditObserver
        ?.getHistory()
        .some((h) => h.event.type === "SHARED_SUBSCRIPTION_BILLED"),
    ).toBe(true);
  });

  it("generates renewal reminders within lead window and deduplicates per cycle", async () => {
    const container = createContainer({ storageMode: "memory" });
    const u = await container.services.users.register({
      name: "User",
      email: "u@test.local",
      password: "password123",
    });

    container.services.subscriptions.create(u.user.id, {
      name: "Gym Membership",
      amountMinor: 5000,
      currency: "USD",
      billingCycle: BillingCycle.MONTHLY,
      nextDueDate: "2027-01-03",
      categoryId: "cat-fitness",
      reminderDaysBefore: 5,
    });
    container.services.subscriptions.create(u.user.id, {
      name: "Far Future Domain",
      amountMinor: 1200,
      currency: "USD",
      billingCycle: BillingCycle.YEARLY,
      nextDueDate: "2027-06-01",
      categoryId: "cat-software",
      reminderDaysBefore: 5,
    });

    const first = container.services.reminders.generateUpcomingReminders("2026-12-31");
    expect(first).toHaveLength(1);
    expect(first[0].message).toContain("Gym Membership");

    // Duplicate run produces zero duplicate reminders
    const second = container.services.reminders.generateUpcomingReminders("2026-12-31");
    expect(second).toHaveLength(0);

    // RenewalReminderObserver emitted notification
    const notifs = container.services.notifications.listForUser(u.user.id);
    expect(notifs).toHaveLength(1);
    expect(notifs[0].message).toContain("Gym Membership");
  });
});
