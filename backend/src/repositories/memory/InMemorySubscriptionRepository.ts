import { Subscription } from "../../models/index.js";
import type { ISubscriptionRepository } from "../interfaces/index.js";

export class InMemorySubscriptionRepository implements ISubscriptionRepository {
  private readonly store = new Map<string, Subscription>();

  async save(subscription: Subscription): Promise<Subscription> {
    const copy = new Subscription(subscription);
    this.store.set(copy.id, copy);
    return new Subscription(copy);
  }

  async findById(id: string): Promise<Subscription | null> {
    const found = this.store.get(id);
    return found ? new Subscription(found) : null;
  }

  async findByUserId(userId: string): Promise<Subscription[]> {
    return Array.from(this.store.values())
      .filter((s) => s.userId === userId)
      .map((s) => new Subscription(s));
  }

  async findDueShared(asOfDate: string): Promise<Subscription[]> {
    return Array.from(this.store.values())
      .filter((s) => s.active && s.groupId !== null && s.nextDueDate <= asOfDate)
      .map((s) => new Subscription(s));
  }

  async findAllActive(): Promise<Subscription[]> {
    return Array.from(this.store.values())
      .filter((s) => s.active)
      .map((s) => new Subscription(s));
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
