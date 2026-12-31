import { randomUUID } from "node:crypto";
import { Category } from "../models/index.js";
import type { ICategoryRepository } from "../repositories/interfaces/index.js";
import { assertNonEmpty } from "../validators/index.js";

const DEFAULT_CATEGORIES: ReadonlyArray<{ id: string; name: string; icon: string }> = [
  { id: "cat-streaming", name: "Streaming", icon: "tv" },
  { id: "cat-music", name: "Music", icon: "music" },
  { id: "cat-software", name: "Software", icon: "code" },
  { id: "cat-fitness", name: "Fitness", icon: "dumbbell" },
  { id: "cat-utilities", name: "Utilities", icon: "zap" },
  { id: "cat-food", name: "Food & Dining", icon: "utensils" },
  { id: "cat-rent", name: "Housing & Rent", icon: "home" },
  { id: "cat-general", name: "General", icon: "tag" },
];

export class CategoryService {
  constructor(private readonly categoryRepo: ICategoryRepository) {}

  async seedDefaults(): Promise<void> {
    for (const def of DEFAULT_CATEGORIES) {
      if (!(await this.categoryRepo.findById(def.id))) {
        await this.categoryRepo.save(
          new Category({ id: def.id, name: def.name, icon: def.icon, userId: null }),
        );
      }
    }
  }

  listForUser(userId: string): Promise<Category[]> {
    return this.categoryRepo.findAllForUser(userId);
  }

  async create(userId: string, input: { name: string; icon?: string }): Promise<Category> {
    const name = assertNonEmpty(input.name, "category name");
    const icon = input.icon?.trim() || "tag";
    return this.categoryRepo.save(
      new Category({ id: randomUUID(), name, icon, userId }),
    );
  }
}
