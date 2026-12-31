import type { DatabaseSync } from "node:sqlite";
import { User } from "../../models/index.js";
import type { IUserRepository } from "../interfaces/index.js";

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(user: User): Promise<User> {
    this.db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, email = excluded.email, password_hash = excluded.password_hash`,
      )
      .run(user.id, user.name, user.email.toLowerCase(), user.passwordHash, user.createdAt);
    return new User({ ...user, email: user.email.toLowerCase() });
  }

  async findById(id: string): Promise<User | null> {
    const row = this.db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = this.db
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?)")
      .get(email) as UserRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findAll(): Promise<User[]> {
    const rows = this.db.prepare("SELECT * FROM users ORDER BY created_at ASC").all() as unknown as UserRow[];
    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(row: UserRow): User {
    return new User({
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      createdAt: row.created_at,
    });
  }
}
