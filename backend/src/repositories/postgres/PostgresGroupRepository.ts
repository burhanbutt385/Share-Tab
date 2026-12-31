import type { IPgExecutor } from "../../config/PostgresConnection.js";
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

export class PostgresGroupRepository implements IGroupRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(group: Group): Promise<Group> {
    await this.db.runInTransaction(async () => {
      await this.db.query(
        `INSERT INTO groups (id, name, currency, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, currency = EXCLUDED.currency`,
        [group.id, group.name, group.currency, group.createdBy, group.createdAt],
      );
      await this.db.query("DELETE FROM group_members WHERE group_id = $1", [group.id]);
      for (const memberId of group.memberIds) {
        await this.db.query(
          "INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [group.id, memberId],
        );
      }
    });
    return new Group(group);
  }

  async findById(id: string): Promise<Group | null> {
    const { rows } = await this.db.query<GroupRow>("SELECT * FROM groups WHERE id = $1", [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<Group[]> {
    const { rows } = await this.db.query<GroupRow>(
      `SELECT g.* FROM groups g
       INNER JOIN group_members gm ON gm.group_id = g.id
       WHERE gm.user_id = $1
       ORDER BY g.created_at DESC`,
      [userId],
    );
    return Promise.all(rows.map((r) => this.mapRow(r)));
  }

  async delete(id: string): Promise<void> {
    await this.db.query("DELETE FROM groups WHERE id = $1", [id]);
  }

  private async mapRow(row: GroupRow): Promise<Group> {
    const { rows: members } = await this.db.query<MemberRow>(
      "SELECT user_id FROM group_members WHERE group_id = $1",
      [row.id],
    );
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
