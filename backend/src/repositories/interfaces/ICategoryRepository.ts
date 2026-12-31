import type { Category } from "../../models/index.js";

export interface ICategoryRepository {
  save(category: Category): Promise<Category>;
  findById(id: string): Promise<Category | null>;
  findAllForUser(userId: string): Promise<Category[]>;
}
