import type { IPgExecutor } from "../../config/PostgresConnection.js";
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

export class PostgresSettlementRepository implements ISettlementRepository {
  constructor(private readonly db: IPgExecutor) {}

  async save(settlement: Settlement): Promise<Settlement> {
    await this.db.query(
      `INSERT INTO settlements (id, group_id, from_user_id, to_user_id, amount_minor, currency, settled_at, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO UPDATE SET note = EXCLUDED.note`,
      [
        settlement.id,
        settlement.groupId,
        settlement.fromUserId,
        settlement.toUserId,
        settlement.amountMinor,
        settlement.currency,
        settlement.settledAt,
        settlement.note,
      ],
    );
    return new Settlement(settlement);
  }

  async findById(id: string): Promise<Settlement | null> {
    const { rows } = await this.db.query<SettlementRow>(
      "SELECT * FROM settlements WHERE id = $1",
      [id],
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByGroupId(groupId: string): Promise<Settlement[]> {
    const { rows } = await this.db.query<SettlementRow>(
      "SELECT * FROM settlements WHERE group_id = $1 ORDER BY settled_at DESC",
      [groupId],
    );
    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(row: SettlementRow): Settlement {
    return new Settlement({
      id: row.id,
      groupId: row.group_id,
      fromUserId: row.from_user_id,
      toUserId: row.to_user_id,
      amountMinor: Number(row.amount_minor),
      currency: row.currency,
      settledAt: row.settled_at,
      note: row.note,
    });
  }
}
