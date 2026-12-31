import { Group } from "../../models/index.js";
import type { IGroupRepository } from "../interfaces/index.js";

export class InMemoryGroupRepository implements IGroupRepository {
  private readonly store = new Map<string, Group>();

  save(group: Group): Group {
    const copy = new Group(group);
    this.store.set(copy.id, copy);
    return new Group(copy);
  }

  findById(id: string): Group | null {
    const found = this.store.get(id);
    return found ? new Group(found) : null;
  }

  findByUserId(userId: string): Group[] {
    return Array.from(this.store.values())
      .filter((g) => g.memberIds.includes(userId))
      .map((g) => new Group(g));
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
