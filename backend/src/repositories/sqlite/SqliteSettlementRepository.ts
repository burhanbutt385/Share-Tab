import type { DatabaseSync } from "node:sqlite";
import { Settlement, type CurrencyCode } from "../../models/index.js";
import type { ISettlementRepository } from "../interfaces/index.js";

interface SettlementRow {
  id: string;
  group_id: string;
  from_user_id: string;
  to_user_id: string;
  amount_minor: number;
  currency: CurrencyCode;
  settled_at: string;
  note: string | null;
}

export class SqliteSettlementRepository implements ISettlementRepository {
  constructor(private readonly db: DatabaseSync) {}

  async save(settlement: Settlement): Promise<Settlement> {
    this.db
      .prepare(
        `INSERT INTO settlements (id, group_id, from_user_id, to_user_id, amount_minor, currency, settled_at, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET note = excluded.note`,
      )
      .run(
        settlement.id,
        settlement.groupId,
        settlement.fromUserId,
        settlement.toUserId,
        settlement.amountMinor,
        settlement.currency,
        settlement.settledAt,
        settlement.note,
      );
    return new Settlement(settlement);
  }

  async findById(id: string): Promise<Settlement | null> {
    const row = this.db
      .prepare("SELECT * FROM settlements WHERE id = ?")
      .get(id) as SettlementRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findByGroupId(groupId: string): Promise<Settlement[]> {
    const rows = this.db
      .prepare("SELECT * FROM settlements WHERE group_id = ? ORDER BY settled_at DESC")
      .all(groupId) as unknown as SettlementRow[];
    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(row: SettlementRow): Settlement {
    return new Settlement({
      id: row.id,
      groupId: row.group_id,
      fromUserId: row.from_user_id,
      toUserId: row.to_user_id,
      amountMinor: row.amount_minor,
      currency: row.currency,
      settledAt: row.settled_at,
      note: row.note,
    });
  }
}
