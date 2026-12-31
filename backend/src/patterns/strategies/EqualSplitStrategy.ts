import { Split, ValidationError, type SplitInput } from "../../models/index.js";
import type { ISplitStrategy } from "./ISplitStrategy.js";

export class EqualSplitStrategy implements ISplitStrategy {
  calculate(totalMinor: number, inputs: SplitInput[]): Split[] {
    if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
      throw new ValidationError("totalMinor must be a positive integer");
    }
    if (inputs.length === 0) {
      throw new ValidationError("At least one participant is required for equal split");
    }

    const sorted = [...inputs].sort((a, b) => a.userId.localeCompare(b.userId));
    const base = Math.floor(totalMinor / sorted.length);
    const remainder = totalMinor % sorted.length;

    return sorted.map(
      (item, index) =>
        new Split({
          userId: item.userId,
          amountMinor: base + (index < remainder ? 1 : 0),
        }),
    );
  }
}
