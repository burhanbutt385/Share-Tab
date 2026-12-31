import type { Group } from "../../models/index.js";

export interface IGroupRepository {
  save(group: Group): Group;
  findById(id: string): Group | null;
  findByUserId(userId: string): Group[];
  delete(id: string): void;
}
