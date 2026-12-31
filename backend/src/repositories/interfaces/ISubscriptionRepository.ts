import type { Subscription } from "../../models/index.js";

export interface ISubscriptionRepository {
  save(subscription: Subscription): Promise<Subscription>;
  findById(id: string): Promise<Subscription | null>;
  findByUserId(userId: string): Promise<Subscription[]>;
  findDueShared(asOfDate: string): Promise<Subscription[]>;
  findAllActive(): Promise<Subscription[]>;
  delete(id: string): Promise<void>;
}
