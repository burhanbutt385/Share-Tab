import type { Subscription } from "../../models/index.js";

export interface ISubscriptionRepository {
  save(subscription: Subscription): Subscription;
  findById(id: string): Subscription | null;
  findByUserId(userId: string): Subscription[];
  findDueShared(asOfDate: string): Subscription[];
  findAllActive(): Subscription[];
  delete(id: string): void;
}
