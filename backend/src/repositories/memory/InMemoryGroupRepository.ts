import { Group } from "../../models/index.js";
import type { IGroupRepository } from "../interfaces/index.js";

export class InMemoryGroupRepository implements IGroupRepository {
  private readonly store = new Map<string, Group>();

  async save(group: Group): Promise<Group> {
    const copy = new Group(group);
    this.store.set(copy.id, copy);
    return new Group(copy);
  }

  async findById(id: string): Promise<Group | null> {
    const found = this.store.get(id);
    return found ? new Group(found) : null;
  }

  async findByUserId(userId: string): Promise<Group[]> {
    return Array.from(this.store.values())
      .filter((g) => g.memberIds.includes(userId))
      .map((g) => new Group(g));
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
