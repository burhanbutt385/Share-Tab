import { SplitType, ValidationError } from "../../src/models/index.js";
import { SplitStrategyFactory } from "../../src/patterns/factories/index.js";

describe("Strategy Pattern: ISplitStrategy implementations", () => {
  const factory = new SplitStrategyFactory();

  it("EqualSplitStrategy divides $100.00 among 3 users with exact cent conservation", () => {
    const strategy = factory.getStrategy(SplitType.EQUAL);
    const splits = strategy.calculate(10_000, [
      { userId: "u-c" },
      { userId: "u-a" },
      { userId: "u-b" },
    ]);

    expect(splits.map((s) => [s.userId, s.amountMinor])).toEqual([
      ["u-a", 3334],
      ["u-b", 3333],
      ["u-c", 3333],
    ]);
    expect(splits.reduce((acc, s) => acc + s.amountMinor, 0)).toBe(10_000);
  });

  it("EqualSplitStrategy handles 1 minor unit across 3 users without negative or lost cents", () => {
    const strategy = factory.getStrategy(SplitType.EQUAL);
    const splits = strategy.calculate(1, [{ userId: "u1" }, { userId: "u2" }, { userId: "u3" }]);
    expect(splits.map((s) => s.amountMinor)).toEqual([1, 0, 0]);
  });

  it("PercentageSplitStrategy uses integer Largest Remainder Method so sum matches total", () => {
    const strategy = factory.getStrategy(SplitType.PERCENTAGE);
    // 33.33%, 33.33%, 33.34% on $100.01 (10001 cents)
    const splits = strategy.calculate(10_001, [
      { userId: "u1", value: 3333 },
      { userId: "u2", value: 3333 },
      { userId: "u3", value: 3334 },
    ]);

    expect(splits.reduce((acc, s) => acc + s.amountMinor, 0)).toBe(10_001);
    expect(splits.every((s) => s.amountMinor >= 3333)).toBe(true);
  });

  it("PercentageSplitStrategy rejects percentages that do not sum to 100.00%", () => {
    const strategy = factory.getStrategy(SplitType.PERCENTAGE);
    expect(() =>
      strategy.calculate(5000, [
        { userId: "u1", value: 5000 },
        { userId: "u2", value: 4000 },
      ]),
    ).toThrow(ValidationError);
  });

  it("ExactSplitStrategy accepts exact matching shares and rejects mismatch", () => {
    const strategy = factory.getStrategy(SplitType.EXACT);
    const splits = strategy.calculate(7500, [
      { userId: "u1", value: 5000 },
      { userId: "u2", value: 2500 },
    ]);
    expect(splits.map((s) => s.amountMinor)).toEqual([5000, 2500]);

    expect(() =>
      strategy.calculate(7500, [
        { userId: "u1", value: 5000 },
        { userId: "u2", value: 2499 },
      ]),
    ).toThrow(ValidationError);
  });

  it("ShareSplitStrategy splits proportionally across prime denominators without rounding drift", () => {
    const strategy = factory.getStrategy(SplitType.SHARES);
    // 1:2:4 shares (sum = 7) on $10.00 (1000 cents)
    const splits = strategy.calculate(1000, [
      { userId: "u1", value: 1 },
      { userId: "u2", value: 2 },
      { userId: "u3", value: 4 },
    ]);

    expect(splits.reduce((acc, s) => acc + s.amountMinor, 0)).toBe(1000);
    // 1000*1/7 = 142 r6, 1000*2/7 = 285 r5, 1000*4/7 = 571 r3 -> leftover 2 goes to u1 and u2
    expect(splits.map((s) => [s.userId, s.amountMinor])).toEqual([
      ["u1", 143],
      ["u2", 286],
      ["u3", 571],
    ]);
  });

  it("ShareSplitStrategy rejects zero or negative share weight", () => {
    const strategy = factory.getStrategy(SplitType.SHARES);
    expect(() =>
      strategy.calculate(1000, [
        { userId: "u1", value: 0 },
        { userId: "u2", value: 2 },
      ]),
    ).toThrow(ValidationError);
  });
});
