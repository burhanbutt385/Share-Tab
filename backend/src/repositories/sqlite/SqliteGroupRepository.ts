import type { DatabaseSync } from "node:sqlite";
import { Group, type CurrencyCode } from "../../models/index.js";
import type { IGroupRepository } from "../interfaces/index.js";

interface GroupRow {
  id: string;
  name: string;
  currency: CurrencyCode;
  created_by: string;
  created_at: string;
}

interface MemberRow {
  user_id: string;
}

export class SqliteGroupRepository implements IGroupRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(group: Group): Promise<Group> {
    this.db.exec("SAVEPOINT sp_save_group");
    try {
      this.db
        .prepare(
          `INSERT INTO groups (id, name, currency, created_by, created_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, currency = excluded.currency`,
        )
        .run(group.id, group.name, group.currency, group.createdBy, group.createdAt);

      this.db.prepare("DELETE FROM group_members WHERE group_id = ?").run(group.id);
      const insertMember = this.db.prepare(
        "INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)",
      );
      for (const memberId of group.memberIds) {
        insertMember.run(group.id, memberId);
      }
      this.db.exec("RELEASE SAVEPOINT sp_save_group");
    } catch (err) {
      this.db.exec("ROLLBACK TO SAVEPOINT sp_save_group");
      this.db.exec("RELEASE SAVEPOINT sp_save_group");
      throw err;
    }
    return new Group(group);
  }

  async findById(id: string): Promise<Group | null> {
    const row = this.db.prepare("SELECT * FROM groups WHERE id = ?").get(id) as GroupRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByUserId(userId: string): Promise<Group[]> {
    const rows = this.db
      .prepare(
        `SELECT g.* FROM groups g
         INNER JOIN group_members gm ON gm.group_id = g.id
         WHERE gm.user_id = ?
         ORDER BY g.created_at DESC`,
      )
      .all(userId) as unknown as GroupRow[];
    return rows.map((r) => this.mapRow(r));
  }

  async delete(id: string): Promise<void> {
    this.db.prepare("DELETE FROM groups WHERE id = ?").run(id);
  }

  private mapRow(row: GroupRow): Group {
    const members = this.db
      .prepare("SELECT user_id FROM group_members WHERE group_id = ?")
      .all(row.id) as unknown as MemberRow[];
    return new Group({
      id: row.id,
      name: row.name,
      currency: row.currency,
      createdBy: row.created_by,
      memberIds: members.map((m) => m.user_id),
      createdAt: row.created_at,
    });
  }
}
