import { Settlement } from "../../models/index.js";
import type { ISettlementRepository } from "../interfaces/index.js";

export class InMemorySettlementRepository implements ISettlementRepository {
  private readonly store = new Map<string, Settlement>();

  async save(settlement: Settlement): Promise<Settlement> {
    const copy = new Settlement(settlement);
    this.store.set(copy.id, copy);
    return new Settlement(copy);
  }

  async findById(id: string): Promise<Settlement | null> {
    const found = this.store.get(id);
    return found ? new Settlement(found) : null;
  }

  async findByGroupId(groupId: string): Promise<Settlement[]> {
    return Array.from(this.store.values())
      .filter((s) => s.groupId === groupId)
      .sort((a, b) => b.settledAt.localeCompare(a.settledAt))
      .map((s) => new Settlement(s));
  }
}
