import type { CurrencyCode } from "./enums.js";

export class Settlement {
  public id: string;
  public groupId: string;
  public fromUserId: string;
  public toUserId: string;
  public amountMinor: number;
  public currency: CurrencyCode;
  public settledAt: string;
  public note: string | null;

  constructor(params: {
    id: string;
    groupId: string;
    fromUserId: string;
    toUserId: string;
    amountMinor: number;
    currency: CurrencyCode;
    settledAt: string;
    note: string | null;
  }) {
    this.id = params.id;
    this.groupId = params.groupId;
    this.fromUserId = params.fromUserId;
    this.toUserId = params.toUserId;
    this.amountMinor = params.amountMinor;
    this.currency = params.currency;
    this.settledAt = params.settledAt;
    this.note = params.note;
  }
}
