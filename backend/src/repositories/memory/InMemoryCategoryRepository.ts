import { Category } from "../../models/index.js";
import type { ICategoryRepository } from "../interfaces/index.js";

export class InMemoryCategoryRepository implements ICategoryRepository {
  private readonly store = new Map<string, Category>();

  async save(category: Category): Promise<Category> {
    const copy = new Category(category);
    this.store.set(copy.id, copy);
    return new Category(copy);
  }

  async findById(id: string): Promise<Category | null> {
    const found = this.store.get(id);
    return found ? new Category(found) : null;
  }

  async findAllForUser(userId: string): Promise<Category[]> {
    return Array.from(this.store.values())
      .filter((c) => c.userId === null || c.userId === userId)
      .map((c) => new Category(c));
  }
}
