import request from "supertest";
import { AppConfig } from "../../src/config/AppConfig.js";
import { DatabaseConnection } from "../../src/config/DatabaseConnection.js";
import { createContainer } from "../../src/container.js";
import { BillingCycle, SplitType } from "../../src/models/index.js";

describe("Security & Industry Standards Verification", () => {
  afterEach(() => {
    DatabaseConnection.resetForTests();
    AppConfig.resetForTests();
  });

  it("blocks IDOR (403) when a non-member tries to access or modify another group, expense, or settlement", async () => {
    const { app } = await createContainer({ storageMode: "sqlite", dbPath: ":memory:" });

    const alice = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice@sec.test",
      password: "password123",
    });
    const bob = await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "bob@sec.test",
      password: "password123",
    });
    const mallory = await request(app).post("/api/auth/register").send({
      name: "Mallory",
      email: "mallory@sec.test",
      password: "password123",
    });

    const aliceAuth = { Authorization: `Bearer ${alice.body.token}` };
    const malloryAuth = { Authorization: `Bearer ${mallory.body.token}` };

    const groupRes = await request(app)
      .post("/api/groups")
      .set(aliceAuth)
      .send({
        name: "Private Flat",
        currency: "USD",
        memberIds: [alice.body.user.id, bob.body.user.id],
      });
    const groupId = groupRes.body.group.id as string;

    const expRes = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .set(aliceAuth)
      .send({
        paidByUserId: alice.body.user.id,
        description: "Rent",
        amountMinor: 20_000,
        currency: "USD",
        categoryId: "cat-rent",
        splitType: SplitType.EQUAL,
        expenseDate: "2026-12-31",
        splitInputs: [{ userId: alice.body.user.id }, { userId: bob.body.user.id }],
      });
    const expenseId = expRes.body.expense.id as string;

    // Mallory (outsider) must get 403 on every group/expense/settlement/shared-sub route
    expect((await request(app).get(`/api/groups/${groupId}`).set(malloryAuth)).status).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/groups/${groupId}/members`)
          .set(malloryAuth)
          .send({ email: "mallory@sec.test" })
      ).status,
    ).toBe(403);
    expect((await request(app).get(`/api/groups/${groupId}/expenses`).set(malloryAuth)).status).toBe(403);
    expect((await request(app).delete(`/api/expenses/${expenseId}`).set(malloryAuth)).status).toBe(403);
    expect((await request(app).get(`/api/groups/${groupId}/balances`).set(malloryAuth)).status).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/groups/${groupId}/settlements`)
          .set(malloryAuth)
          .send({
            fromUserId: bob.body.user.id,
            toUserId: alice.body.user.id,
            amountMinor: 1000,
            currency: "USD",
          })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/subscriptions")
          .set(malloryAuth)
          .send({
            name: "Hijack Sub",
            amountMinor: 1000,
            currency: "USD",
            billingCycle: BillingCycle.MONTHLY,
            nextDueDate: "2027-01-01",
            categoryId: "cat-streaming",
            groupId,
            payerUserId: alice.body.user.id,
            splitType: SplitType.EQUAL,
          })
      ).status,
    ).toBe(403);

    // Removing a member who still owes money must return 409 Conflict
    const removeBob = await request(app)
      .delete(`/api/groups/${groupId}/members/${bob.body.user.id}`)
      .set(aliceAuth);
    expect(removeBob.status).toBe(409);
  });

  it("authenticates via HttpOnly cookie, clears it on logout, and rejects expired tokens", async () => {
    const container = await createContainer({ storageMode: "memory" });
    const { app, authHelper } = container;

    const reg = await request(app).post("/api/auth/register").send({
      name: "Cookie User",
      email: "cookie@sec.test",
      password: "password123",
    });
    expect(reg.status).toBe(201);
    const setCookie = reg.headers["set-cookie"]?.[0] ?? "";
    expect(setCookie).toContain("sda_session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    // Cookie authenticates protected routes without any Authorization header
    const me = await request(app).get("/api/auth/me").set("Cookie", setCookie);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("cookie@sec.test");

    // Logout expires the session cookie
    const logout = await request(app).post("/api/auth/logout");
    expect(logout.status).toBe(204);
    expect(logout.headers["set-cookie"]?.[0]).toContain("Max-Age=0");

    // Expired token is rejected with 401
    const expiredToken = authHelper.signToken(reg.body.user.id, Date.now() - 10_000, 1000);
    const expiredRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error).toContain("expired");
  });

  it("rejects mixed currencies inside a group (expenses, settlements, shared subscriptions)", async () => {
    const { app } = await createContainer({ storageMode: "memory" });
    const u1 = await request(app).post("/api/auth/register").send({
      name: "U1",
      email: "u1@cur.test",
      password: "password123",
    });
    const u2 = await request(app).post("/api/auth/register").send({
      name: "U2",
      email: "u2@cur.test",
      password: "password123",
    });
    const auth = { Authorization: `Bearer ${u1.body.token}` };
    const grp = await request(app)
      .post("/api/groups")
      .set(auth)
      .send({ name: "USD Group", currency: "USD", memberIds: [u1.body.user.id, u2.body.user.id] });
    const groupId = grp.body.group.id as string;

    const badExpense = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .set(auth)
      .send({
        paidByUserId: u1.body.user.id,
        description: "Wrong Currency",
        amountMinor: 5000,
        currency: "PKR",
        categoryId: "cat-food",
        splitType: SplitType.EQUAL,
        expenseDate: "2026-12-31",
        splitInputs: [{ userId: u1.body.user.id }, { userId: u2.body.user.id }],
      });
    expect(badExpense.status).toBe(400);

    const badSettlement = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .set(auth)
      .send({
        fromUserId: u2.body.user.id,
        toUserId: u1.body.user.id,
        amountMinor: 1000,
        currency: "EUR",
      });
    expect(badSettlement.status).toBe(400);

    const badSharedSub = await request(app)
      .post("/api/subscriptions")
      .set(auth)
      .send({
        name: "PKR Sub in USD Group",
        amountMinor: 1500,
        currency: "PKR",
        billingCycle: BillingCycle.MONTHLY,
        nextDueDate: "2027-01-01",
        categoryId: "cat-streaming",
        groupId,
        payerUserId: u1.body.user.id,
        splitType: SplitType.EQUAL,
      });
    expect(badSharedSub.status).toBe(400);
  });

  it("disables demo seed in production, scopes process-due to caller, hides /api/users, sets security headers, and rate limits login", async () => {
    const { app } = await createContainer({
      storageMode: "memory",
      enableDemoSeed: false,
      isProduction: true,
      authRateLimitMax: 4,
    });

    // Security headers & no x-powered-by
    const health = await request(app).get("/api/health");
    expect(health.headers["x-powered-by"]).toBeUndefined();
    expect(health.headers["x-content-type-options"]).toBe("nosniff");
    expect(health.headers["x-frame-options"]).toBe("DENY");
    expect(health.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(health.body.demoEnabled).toBe(false);

    // Demo seed endpoint not mounted when disabled
    const demo = await request(app).post("/api/demo/seed").send({});
    expect(demo.status).toBe(404);

    // User directory dump endpoint is gone
    const alice = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice@prod.test",
      password: "password123",
    });
    const bob = await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "bob@prod.test",
      password: "password123",
    });
    const aliceAuth = { Authorization: `Bearer ${alice.body.token}` };
    const bobAuth = { Authorization: `Bearer ${bob.body.token}` };

    expect((await request(app).get("/api/users").set(aliceAuth)).status).toBe(404);
    const lookup = await request(app)
      .get("/api/users/lookup?email=bob@prod.test")
      .set(aliceAuth);
    expect(lookup.status).toBe(200);
    expect(lookup.body.user.id).toBe(bob.body.user.id);

    // Bob's process-due call must NOT bill Alice's shared subscription
    const grp = await request(app)
      .post("/api/groups")
      .set(aliceAuth)
      .send({ name: "Alice Solo", currency: "USD", memberIds: [alice.body.user.id] });
    await request(app)
      .post("/api/subscriptions")
      .set(aliceAuth)
      .send({
        name: "Alice Cloud",
        amountMinor: 1000,
        currency: "USD",
        billingCycle: BillingCycle.MONTHLY,
        nextDueDate: "2020-01-01",
        categoryId: "cat-software",
        groupId: grp.body.group.id,
        payerUserId: alice.body.user.id,
        splitType: SplitType.EQUAL,
      });

    const bobProcess = await request(app)
      .post("/api/subscriptions/process-due")
      .set(bobAuth)
      .send({ asOfDate: "2099-01-01" });
    expect(bobProcess.status).toBe(200);
    expect(bobProcess.body.generatedExpenses).toHaveLength(0);

    // Auth rate limiter returns 429 once limit exceeded
    await request(app).post("/api/auth/login").send({ email: "x@x.test", password: "wrongpassword" });
    await request(app).post("/api/auth/login").send({ email: "x@x.test", password: "wrongpassword" });
    const throttled = await request(app)
      .post("/api/auth/login")
      .send({ email: "x@x.test", password: "wrongpassword" });
    expect(throttled.status).toBe(429);
  });

  it("refuses startup in production without a strong TOKEN_SECRET", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.TOKEN_SECRET;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.TOKEN_SECRET;
      AppConfig.resetForTests();
      expect(() => AppConfig.getInstance()).toThrow(/TOKEN_SECRET/);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevSecret === undefined) delete process.env.TOKEN_SECRET;
      else process.env.TOKEN_SECRET = prevSecret;
      AppConfig.resetForTests();
    }
  });
});
