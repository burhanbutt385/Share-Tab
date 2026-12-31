import { SplitType, ValidationError } from "../../models/index.js";
import {
  EqualSplitStrategy,
  ExactSplitStrategy,
  PercentageSplitStrategy,
  ShareSplitStrategy,
  type ISplitStrategy,
} from "../strategies/index.js";

/** Factory Pattern: resolves SplitType enum into the matching ISplitStrategy */
export class SplitStrategyFactory {
  private readonly strategies: ReadonlyMap<SplitType, ISplitStrategy>;

  constructor() {
    this.strategies = new Map<SplitType, ISplitStrategy>([
      [SplitType.EQUAL, new EqualSplitStrategy()],
      [SplitType.PERCENTAGE, new PercentageSplitStrategy()],
      [SplitType.EXACT, new ExactSplitStrategy()],
      [SplitType.SHARES, new ShareSplitStrategy()],
    ]);
  }

  getStrategy(type: SplitType): ISplitStrategy {
    const strategy = this.strategies.get(type);
    if (!strategy) {
      throw new ValidationError(`Unsupported split type: ${String(type)}`);
    }
    return strategy;
  }
}
