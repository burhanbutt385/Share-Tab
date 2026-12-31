import { DebtSimplifier } from "../../src/services/index.js";

describe("DebtSimplifier", () => {
  const simplifier = new DebtSimplifier();

  it("simplifies A owes B $50 and B owes C $50 into a single A -> C $50 payment", () => {
    const nets = new Map<string, number>([
      ["A", -5000],
      ["B", 0],
      ["C", 5000],
    ]);

    expect(simplifier.simplify(nets)).toEqual([
      { fromUserId: "A", toUserId: "C", amountMinor: 5000 },
    ]);
  });

  it("eliminates closed debt cycles completely (0 transfers)", () => {
    const nets = new Map<string, number>([
      ["A", 0],
      ["B", 0],
      ["C", 0],
    ]);
    expect(simplifier.simplify(nets)).toEqual([]);
  });

  it("conserves every member net balance in a complex 5-person group", () => {
    const nets = new Map<string, number>([
      ["u1", -4500],
      ["u2", -2500],
      ["u3", -1000],
      ["u4", 5000],
      ["u5", 3000],
    ]);

    const transfers = simplifier.simplify(nets);
    expect(transfers.length).toBeLessThanOrEqual(4);

    // Applying all transfers must zero out every member's balance
    const remaining = new Map(nets);
    for (const t of transfers) {
      remaining.set(t.fromUserId, (remaining.get(t.fromUserId) ?? 0) + t.amountMinor);
      remaining.set(t.toUserId, (remaining.get(t.toUserId) ?? 0) - t.amountMinor);
    }
    for (const bal of remaining.values()) {
      expect(bal).toBe(0);
    }
  });
});
