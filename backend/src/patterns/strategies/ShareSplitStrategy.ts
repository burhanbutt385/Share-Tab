import { Split, ValidationError, type SplitInput } from "../../models/index.js";
import type { ISplitStrategy } from "./ISplitStrategy.js";

/**
 * Splits totalMinor proportionally by positive integer share weights.
 * Uses exact integer Hamilton Largest Remainder Method so sum(splits) === totalMinor.
 */
export class ShareSplitStrategy implements ISplitStrategy {
  calculate(totalMinor: number, inputs: SplitInput[]): Split[] {
    if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
      throw new ValidationError("totalMinor must be a positive integer");
    }
    if (inputs.length === 0) {
      throw new ValidationError("At least one participant is required for share split");
    }

    let totalShares = 0;
    for (const item of inputs) {
      if (typeof item.value !== "number" || !Number.isInteger(item.value) || item.value <= 0) {
        throw new ValidationError(`Share weight must be a positive integer for user ${item.userId}`);
      }
      totalShares += item.value;
    }

    const rows = inputs.map((item) => {
      const weight = item.value as number;
      const numerator = totalMinor * weight;
      return {
        userId: item.userId,
        floor: Math.floor(numerator / totalShares),
        remainder: numerator % totalShares,
      };
    });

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
