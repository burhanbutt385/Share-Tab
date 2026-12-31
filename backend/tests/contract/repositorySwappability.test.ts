import type { SQLInputValue } from "node:sqlite";
import type { QueryResultRow } from "pg";
import { DatabaseConnection } from "../../src/config/DatabaseConnection.js";
import type { IPgExecutor } from "../../src/config/PostgresConnection.js";
import { createContainer } from "../../src/container.js";
import { BillingCycle, SplitType } from "../../src/models/index.js";

/**
 * Lightweight PostgreSQL-syntax executor backed by in-memory SQLite so we verify
 * all 8 Postgres*Repository SQL queries & transactions without an external DB server.
 */
function createSqliteBackedPgExecutor(): IPgExecutor {
  const db = DatabaseConnection.getInstance(":memory:").getDb();
  let spCounter = 0;

  return {
    async query<R extends QueryResultRow = QueryResultRow>(
      text: string,
      params: unknown[] = [],
    ): Promise<{ rows: R[] }> {
      // Translate PostgreSQL $1..$N placeholders & boolean literals for SQLite execution
      const sqliteSql = text
        .replace(/\$\d+/g, "?")
        .replace(/\bTRUE\b/g, "1")
        .replace(/\bFALSE\b/g, "0");
      const normalizedParams = params.map((p) => {
        if (typeof p === "boolean") return p ? 1 : 0;
        return (p ?? null) as SQLInputValue;
      });
      const trimmed = sqliteSql.trim().toUpperCase();
      if (trimmed.startsWith("SELECT")) {
        const rows = db.prepare(sqliteSql).all(...normalizedParams) as unknown as R[];
        return { rows };
      }
      db.prepare(sqliteSql).run(...normalizedParams);
      return { rows: [] };
    },
    async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
      const sp = `pg_test_sp_${++spCounter}`;
      db.exec(`SAVEPOINT ${sp}`);
      try {
        const res = await work();
        db.exec(`RELEASE SAVEPOINT ${sp}`);
        return res;
      } catch (err) {
        db.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
        db.exec(`RELEASE SAVEPOINT ${sp}`);
        throw err;
      }
    },
  };
}

/**
 * Contract & Swappability Test (Proves Guidelines §2 Low Coupling & §4 Viva Question #4).
 * Runs the EXACT same end-to-end business workflow across ALL THREE adapters:
 * InMemory, SQLite, and PostgreSQL.
 */
describe.each(["memory", "sqlite", "postgres"] as const)(
  "Repository Contract & Swappability (%s adapter)",
  (storageMode) => {
    afterEach(() => {
      DatabaseConnection.resetForTests();
    });

    it("executes full end-to-end subscription, split, simplification, settlement, shared billing, and report flow identically", async () => {
      const container = await createContainer({
        storageMode,
        dbPath: ":memory:",
        pgExecutor: storageMode === "postgres" ? createSqliteBackedPgExecutor() : undefined,
      });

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

      const group = await container.services.groups.create(burhan.user.id, {
        name: "Roommates",
        currency: "USD",
        memberIds: [burhan.user.id, ali.user.id, sara.user.id],
      });

      // Chain debt: Ali pays $100 for Burhan+Ali; Sara pays $100 for Ali+Sara
      await container.services.expenses.createExpense(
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
      await container.services.expenses.createExpense(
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

      const beforeSettle = await container.services.settlements.getGroupBalances(
        group.id,
        burhan.user.id,
      );
      expect(beforeSettle.rawDebts).toHaveLength(2);
      expect(beforeSettle.simplifiedDebts).toEqual([
        { fromUserId: burhan.user.id, toUserId: sara.user.id, amountMinor: 5000 },
      ]);

      await container.services.settlements.recordSettlement(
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

      const afterSettle = await container.services.settlements.getGroupBalances(
        group.id,
        burhan.user.id,
      );
      expect(afterSettle.simplifiedDebts).toEqual([]);

      // Add personal + shared subscriptions, trigger billing & reminders, verify report
      await container.services.subscriptions.create(burhan.user.id, {
        name: "Spotify",
        amountMinor: 999,
        currency: "USD",
        billingCycle: BillingCycle.MONTHLY,
        nextDueDate: "2027-01-02",
        categoryId: "cat-music",
        reminderDaysBefore: 5,
      });
      await container.services.subscriptions.create(burhan.user.id, {
        name: "Netflix Shared",
        amountMinor: 1500,
        currency: "USD",
        billingCycle: BillingCycle.MONTHLY,
        nextDueDate: "2026-12-31",
        categoryId: "cat-streaming",
        reminderDaysBefore: 3,
        groupId: group.id,
        payerUserId: burhan.user.id,
        splitType: SplitType.EQUAL,
        splitInputs: [
          { userId: burhan.user.id },
          { userId: ali.user.id },
          { userId: sara.user.id },
        ],
      });

      const billed = await container.services.sharedBilling.processDueSubscriptions("2026-12-31");
      expect(billed).toHaveLength(1);
      expect(billed[0].splits.map((s) => s.amountMinor)).toEqual([500, 500, 500]);

      const reminders = await container.services.reminders.generateUpcomingReminders("2026-12-31");
      expect(reminders).toHaveLength(1);

      const report = await container.services.reports.getDashboardReport(
        burhan.user.id,
        "2026-12-31",
      );
      expect(report.subscriptionSummaries[0].monthlyMinor).toBe(2499);
      expect(report.upcomingBills).toHaveLength(1);
      expect(report.outstandingBalances[0].userNetMinor).toBe(1000);
    });
  },
);
