import type { Group } from "../../models/index.js";

export interface IGroupRepository {
  save(group: Group): Promise<Group>;
  findById(id: string): Promise<Group | null>;
  findByUserId(userId: string): Promise<Group[]>;
  delete(id: string): Promise<void>;
}
