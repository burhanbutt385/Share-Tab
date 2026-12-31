import { Settlement } from "../../models/index.js";
import type { ISettlementRepository } from "../interfaces/index.js";

export class InMemorySettlementRepository implements ISettlementRepository {
  private readonly store = new Map<string, Settlement>();

  save(settlement: Settlement): Settlement {
    const copy = new Settlement(settlement);
    this.store.set(copy.id, copy);
    return new Settlement(copy);
  }

  findById(id: string): Settlement | null {
    const found = this.store.get(id);
    return found ? new Settlement(found) : null;
  }

  findByGroupId(groupId: string): Settlement[] {
    return Array.from(this.store.values())
      .filter((s) => s.groupId === groupId)
      .sort((a, b) => b.settledAt.localeCompare(a.settledAt))
      .map((s) => new Settlement(s));
  }
}
