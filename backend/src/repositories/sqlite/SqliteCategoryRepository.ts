import type { DatabaseSync } from "node:sqlite";
import { Category } from "../../models/index.js";
import type { ICategoryRepository } from "../interfaces/index.js";

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  user_id: string | null;
}

export class SqliteCategoryRepository implements ICategoryRepository {
  constructor(private readonly db: DatabaseSync) {}

  save(category: Category): Category {
    this.db
      .prepare(
        `INSERT INTO categories (id, name, icon, user_id)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, icon = excluded.icon`,
      )
      .run(category.id, category.name, category.icon, category.userId);
    return new Category(category);
  }

  findById(id: string): Category | null {
    const row = this.db.prepare("SELECT * FROM categories WHERE id = ?").get(id) as CategoryRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  findAllForUser(userId: string): Category[] {
    const rows = this.db
      .prepare("SELECT * FROM categories WHERE user_id IS NULL OR user_id = ? ORDER BY name ASC")
      .all(userId) as unknown as CategoryRow[];
    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(row: CategoryRow): Category {
    return new Category({
      id: row.id,
      name: row.name,
      icon: row.icon,
      userId: row.user_id,
    });
  }
}
