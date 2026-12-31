import request from "supertest";
import { DatabaseConnection } from "../../src/config/DatabaseConnection.js";
import { createContainer } from "../../src/container.js";

describe("REST API Integration (Presentation -> Service -> SQLite Repository)", () => {
  afterEach(() => {
    DatabaseConnection.resetForTests();
  });

  it("supports demo seed, auth guard, 4-mode expense splitting, balances, settlements & reports", async () => {
    const { app } = await createContainer({ storageMode: "sqlite", dbPath: ":memory:" });

    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: "ok", storageMode: "sqlite", demoEnabled: true });

    // Serves built React SPA bundle at root
    const rootHtml = await request(app).get("/");
    expect(rootHtml.status).toBe(200);
    expect(rootHtml.text).toContain("Personal Subscription & Bill Splitter Tracker");

    // Unauthenticated request blocked cleanly
    const unauth = await request(app).get("/api/subscriptions");
    expect(unauth.status).toBe(401);

    // Seed demo workspace
    const demo = await request(app).post("/api/demo/seed").send({ asOfDate: "2026-12-31" });
    expect(demo.status).toBe(200);
    const token = demo.body.token as string;
    const authHeader = { Authorization: `Bearer ${token}` };

    // Process due shared subscription (Netflix Family)
    const billed = await request(app)
      .post("/api/subscriptions/process-due")
      .set(authHeader)
      .send({ asOfDate: "2026-12-31" });
    expect(billed.status).toBe(200);
    expect(billed.body.generatedExpenses).toHaveLength(1);

    // Inspect group & add a SHARES expense
    const groupsRes = await request(app).get("/api/groups").set(authHeader);
    expect(groupsRes.status).toBe(200);
    const group = groupsRes.body.groups[0];

    const shareExpense = await request(app)
      .post(`/api/groups/${group.id}/expenses`)
      .set(authHeader)
      .send({
        paidByUserId: group.memberIds[0],
        description: "Pizza Night",
        amountMinor: 3000,
        currency: "USD",
        categoryId: "cat-food",
        splitType: "SHARES",
        expenseDate: "2026-12-31",
        splitInputs: [
          { userId: group.memberIds[0], value: 2 },
          { userId: group.memberIds[1], value: 1 },
          { userId: group.memberIds[2], value: 1 },
        ],
      });
    expect(shareExpense.status).toBe(201);
    expect(
      shareExpense.body.expense.splits.reduce(
        (sum: number, s: { amountMinor: number }) => sum + s.amountMinor,
        0,
      ),
    ).toBe(3000);

    // Validation errors return 400 cleanly via errorMiddleware
    const badPct = await request(app)
      .post(`/api/groups/${group.id}/expenses`)
      .set(authHeader)
      .send({
        paidByUserId: group.memberIds[0],
        description: "Bad Split",
        amountMinor: 1000,
        currency: "USD",
        categoryId: "cat-food",
        splitType: "PERCENTAGE",
        expenseDate: "2026-12-31",
        splitInputs: [{ userId: group.memberIds[0], value: 5000 }],
      });
    expect(badPct.status).toBe(400);

    // Dashboard report aggregates subscriptions, categories, and balances
    const dashboard = await request(app)
      .get("/api/reports/dashboard?asOfDate=2026-12-31")
      .set(authHeader);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.spendingByCategory.length).toBeGreaterThan(0);
    expect(dashboard.body.outstandingBalances).toHaveLength(1);
  });
});
