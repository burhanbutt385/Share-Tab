import { DatabaseConnection } from "../../src/config/DatabaseConnection.js";
import { createContainer } from "../../src/container.js";
import { BillingCycle, SplitType } from "../../src/models/index.js";

/**
 * Contract & Swappability Test (Proves Guidelines §2 Low Coupling & §4 Viva Question #4).
 * Runs the EXACT same business workflow against BOTH InMemory and SQLite repositories.
 */
describe.each(["memory", "sqlite"] as const)(
  "Repository Contract & Swappability (%s adapter)",
  (storageMode) => {
    afterEach(() => {
      DatabaseConnection.resetForTests();
    });

    it("executes full end-to-end subscription, split, simplification, settlement, and report flow identically", async () => {
      const container = createContainer({ storageMode, dbPath: ":memory:" });

      const burhan = await container.services.users.register({
        name: "Burhan",
        email: "burhan@swap.test",
        password: "password123",
      });
      const ali = await container.services.users.register({
        name: "Ali",
        email: "ali@swap.test",
        password: "password123",
      });
      const sara = await container.services.users.register({
        name: "Sara",
        email: "sara@swap.test",
        password: "password123",
      });

      const group = container.services.groups.create(burhan.user.id, {
        name: "Roommates",
        currency: "USD",
        memberIds: [burhan.user.id, ali.user.id, sara.user.id],
      });

      // Chain debt: Ali pays $100 for Burhan+Ali; Sara pays $100 for Ali+Sara
      container.services.expenses.createExpense(
        {
          groupId: group.id,
          paidByUserId: ali.user.id,
          description: "Groceries",
          amountMinor: 10_000,
          currency: "USD",
          categoryId: "cat-food",
          splitType: SplitType.EQUAL,
          expenseDate: "2026-12-31",
          splitInputs: [{ userId: burhan.user.id }, { userId: ali.user.id }],
        },
        ali.user.id,
      );
      container.services.expenses.createExpense(
        {
          groupId: group.id,
          paidByUserId: sara.user.id,
          description: "WiFi",
          amountMinor: 10_000,
          currency: "USD",
          categoryId: "cat-utilities",
          splitType: SplitType.EQUAL,
          expenseDate: "2026-12-31",
          splitInputs: [{ userId: ali.user.id }, { userId: sara.user.id }],
        },
        sara.user.id,
      );

      const beforeSettle = container.services.settlements.getGroupBalances(
        group.id,
        burhan.user.id,
      );
      expect(beforeSettle.rawDebts).toHaveLength(2);
      expect(beforeSettle.simplifiedDebts).toEqual([
        { fromUserId: burhan.user.id, toUserId: sara.user.id, amountMinor: 5000 },
      ]);

      // Settle simplified debt -> balances become zero
      container.services.settlements.recordSettlement(
        {
          groupId: group.id,
          fromUserId: burhan.user.id,
          toUserId: sara.user.id,
          amountMinor: 5000,
          currency: "USD",
          note: "Bank transfer",
        },
        burhan.user.id,
      );

      const afterSettle = container.services.settlements.getGroupBalances(group.id, burhan.user.id);
      expect(afterSettle.simplifiedDebts).toEqual([]);

      // Add personal subscription and check dashboard report
      container.services.subscriptions.create(burhan.user.id, {
        name: "Spotify",
        amountMinor: 999,
        currency: "USD",
        billingCycle: BillingCycle.MONTHLY,
        nextDueDate: "2027-01-02",
        categoryId: "cat-music",
        reminderDaysBefore: 5,
      });

      const reminders = container.services.reminders.generateUpcomingReminders("2026-12-31");
      expect(reminders).toHaveLength(1);

      const report = container.services.reports.getDashboardReport(burhan.user.id, "2026-12-31");
      expect(report.subscriptionSummaries[0].monthlyMinor).toBe(999);
      expect(report.upcomingBills).toHaveLength(1);
      expect(report.outstandingBalances[0].userNetMinor).toBe(0);
    });
  },
);
