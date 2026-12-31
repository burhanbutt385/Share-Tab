import type { IPgExecutor } from "../../config/PostgresConnection.js";
import { Category } from "../../models/index.js";
import type { ICategoryRepository } from "../interfaces/index.js";

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  user_id: string | null;
}

export class PostgresCategoryRepository implements ICategoryRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(category: Category): Promise<Category> {
    await this.db.query(
      `INSERT INTO categories (id, name, icon, user_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon`,
      [category.id, category.name, category.icon, category.userId],
    );
    return new Category(category);
  }

  async findById(id: string): Promise<Category | null> {
    const { rows } = await this.db.query<CategoryRow>("SELECT * FROM categories WHERE id = $1", [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findAllForUser(userId: string): Promise<Category[]> {
    const { rows } = await this.db.query<CategoryRow>(
      "SELECT * FROM categories WHERE user_id IS NULL OR user_id = $1 ORDER BY name ASC",
      [userId],
    );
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
