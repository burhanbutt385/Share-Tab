import { Subscription } from "../../models/index.js";
import type { ISubscriptionRepository } from "../interfaces/index.js";

export class InMemorySubscriptionRepository implements ISubscriptionRepository {
  private readonly store = new Map<string, Subscription>();

  save(subscription: Subscription): Subscription {
    const copy = new Subscription(subscription);
    this.store.set(copy.id, copy);
    return new Subscription(copy);
  }

  findById(id: string): Subscription | null {
    const found = this.store.get(id);
    return found ? new Subscription(found) : null;
  }

  findByUserId(userId: string): Subscription[] {
    return Array.from(this.store.values())
      .filter((s) => s.userId === userId)
      .map((s) => new Subscription(s));
  }

  findDueShared(asOfDate: string): Subscription[] {
    return Array.from(this.store.values())
      .filter((s) => s.active && s.groupId !== null && s.nextDueDate <= asOfDate)
      .map((s) => new Subscription(s));
  }

  findAllActive(): Subscription[] {
    return Array.from(this.store.values())
      .filter((s) => s.active)
      .map((s) => new Subscription(s));
  }

  delete(id: string): void {
    this.store.delete(id);
  }
}
