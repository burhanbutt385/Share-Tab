import { Split, ValidationError, type SplitInput } from "../../models/index.js";
import type { ISplitStrategy } from "./ISplitStrategy.js";

export class ExactSplitStrategy implements ISplitStrategy {
  calculate(totalMinor: number, inputs: SplitInput[]): Split[] {
    if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
      throw new ValidationError("totalMinor must be a positive integer");
    }
    if (inputs.length === 0) {
      throw new ValidationError("At least one participant is required for exact split");
    }

    let sum = 0;
    const splits = [...inputs]
      .sort((a, b) => a.userId.localeCompare(b.userId))
      .map((item) => {
        if (typeof item.value !== "number" || !Number.isInteger(item.value) || item.value < 0) {
          throw new ValidationError(`Exact amount must be a non-negative integer for user ${item.userId}`);
        }
        sum += item.value;
        return new Split({ userId: item.userId, amountMinor: item.value });
      });

    if (sum !== totalMinor) {
      throw new ValidationError(
        `Exact split amounts must sum to ${totalMinor} minor units, got ${sum}`,
      );
    }
    return splits;
  }
}
