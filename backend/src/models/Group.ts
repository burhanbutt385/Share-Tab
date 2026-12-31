import type { CurrencyCode } from "./enums.js";

export class Group {
  public id: string;
  public name: string;
  public currency: CurrencyCode;
  public createdBy: string;
  public memberIds: string[];
  public createdAt: string;

  constructor(params: {
    id: string;
    name: string;
    currency: CurrencyCode;
    createdBy: string;
    memberIds: string[];
    createdAt: string;
  }) {
    this.id = params.id;
    this.name = params.name;
    this.currency = params.currency;
    this.createdBy = params.createdBy;
    this.memberIds = [...params.memberIds];
    this.createdAt = params.createdAt;
  }
}
