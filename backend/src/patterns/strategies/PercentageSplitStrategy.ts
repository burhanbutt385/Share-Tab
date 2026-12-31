import { Split, ValidationError, type SplitInput } from "../../models/index.js";
import type { ISplitStrategy } from "./ISplitStrategy.js";

const BASIS_POINTS_TOTAL = 10_000;

/**
 * Splits totalMinor by integer basis points (10000 = 100.00%).
 * Uses exact integer Hamilton Largest Remainder Method so sum(splits) === totalMinor.
 */
export class PercentageSplitStrategy implements ISplitStrategy {
  calculate(totalMinor: number, inputs: SplitInput[]): Split[] {
    if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
      throw new ValidationError("totalMinor must be a positive integer");
    }
    if (inputs.length === 0) {
      throw new ValidationError("At least one participant is required for percentage split");
    }

    let bpsSum = 0;
    const rows = inputs.map((item) => {
      const bps = item.value;
      if (typeof bps !== "number" || !Number.isInteger(bps) || bps < 0) {
        throw new ValidationError(`Invalid percentage basis points for user ${item.userId}`);
      }
      bpsSum += bps;
      const numerator = totalMinor * bps;
      return {
        userId: item.userId,
        floor: Math.floor(numerator / BASIS_POINTS_TOTAL),
        remainder: numerator % BASIS_POINTS_TOTAL,
      };
    });

    if (bpsSum !== BASIS_POINTS_TOTAL) {
      throw new ValidationError(
        `Percentages must total 100.00% (${BASIS_POINTS_TOTAL} bps), got ${(bpsSum / 100).toFixed(2)}%`,
      );
    }

    let leftover = totalMinor - rows.reduce((sum, r) => sum + r.floor, 0);
    const ranked = [...rows].sort(
      (a, b) => b.remainder - a.remainder || a.userId.localeCompare(b.userId),
    );
    const bonusUsers = new Set<string>();
    for (const entry of ranked) {
      if (leftover <= 0) break;
      bonusUsers.add(entry.userId);
      leftover -= 1;
    }

    return rows
      .sort((a, b) => a.userId.localeCompare(b.userId))
      .map(
        (row) =>
          new Split({
            userId: row.userId,
            amountMinor: row.floor + (bonusUsers.has(row.userId) ? 1 : 0),
          }),
      );
  }
}
