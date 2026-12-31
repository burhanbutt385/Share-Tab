import type { Category } from "../../models/index.js";

export interface ICategoryRepository {
  save(category: Category): Category;
  findById(id: string): Category | null;
  findAllForUser(userId: string): Category[];
}
