import type { Split, SplitInput } from "../../models/index.js";

/** Strategy Pattern interface for all bill-splitting algorithms */
export interface ISplitStrategy {
  calculate(totalMinor: number, inputs: SplitInput[]): Split[];
}
