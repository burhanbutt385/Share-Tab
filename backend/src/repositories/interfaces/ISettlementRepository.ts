import type { Settlement } from "../../models/index.js";

export interface ISettlementRepository {
  save(settlement: Settlement): Settlement;
  findById(id: string): Settlement | null;
  findByGroupId(groupId: string): Settlement[];
}
