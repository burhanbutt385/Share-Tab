import { User } from "../../models/index.js";
import type { IUserRepository } from "../interfaces/index.js";

export class InMemoryUserRepository implements IUserRepository {
  private readonly store = new Map<string, User>();

  async save(user: User): Promise<User> {
    const copy = new User({ ...user, email: user.email.toLowerCase() });
    this.store.set(copy.id, copy);
    return new User(copy);
  }

  async findById(id: string): Promise<User | null> {
    const found = this.store.get(id);
    return found ? new User(found) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.toLowerCase();
    for (const user of this.store.values()) {
      if (user.email.toLowerCase() === normalized) {
        return new User(user);
      }
    }
    return null;
  }

  async findAll(): Promise<User[]> {
    return Array.from(this.store.values()).map((u) => new User(u));
  }
}
