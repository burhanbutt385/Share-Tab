import { User } from "../../models/index.js";
import type { IUserRepository } from "../interfaces/index.js";

export class InMemoryUserRepository implements IUserRepository {
  private readonly store = new Map<string, User>();

  save(user: User): User {
    const copy = new User(user);
    this.store.set(copy.id, copy);
    return new User(copy);
  }

  findById(id: string): User | null {
    const found = this.store.get(id);
    return found ? new User(found) : null;
  }

  findByEmail(email: string): User | null {
    const normalized = email.toLowerCase();
    for (const user of this.store.values()) {
      if (user.email.toLowerCase() === normalized) {
        return new User(user);
      }
    }
    return null;
  }

  findAll(): User[] {
    return Array.from(this.store.values()).map((u) => new User(u));
  }
}
