import type { Settlement } from "../../models/index.js";

export interface ISettlementRepository {
  save(settlement: Settlement): Promise<Settlement>;
  findById(id: string): Promise<Settlement | null>;
  findByGroupId(groupId: string): Promise<Settlement[]>;
}
