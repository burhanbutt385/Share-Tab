import type { IPgExecutor } from "../../config/PostgresConnection.js";
import { User } from "../../models/index.js";
import type { IUserRepository } from "../interfaces/index.js";

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export class PostgresUserRepository implements IUserRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(user: User): Promise<User> {
    const normalizedEmail = user.email.toLowerCase();
    await this.db.query(
      `INSERT INTO users (id, name, email, password_hash, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE
       SET name = EXCLUDED.name, email = EXCLUDED.email, password_hash = EXCLUDED.password_hash`,
      [user.id, user.name, normalizedEmail, user.passwordHash, user.createdAt],
    );
    return new User({ ...user, email: normalizedEmail });
  }

  async findById(id: string): Promise<User | null> {
    const { rows } = await this.db.query<UserRow>("SELECT * FROM users WHERE id = $1", [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const { rows } = await this.db.query<UserRow>(
      "SELECT * FROM users WHERE LOWER(email) = LOWER($1)",
      [email],
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findAll(): Promise<User[]> {
    const { rows } = await this.db.query<UserRow>("SELECT * FROM users ORDER BY created_at ASC");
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
