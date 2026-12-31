import type { CurrencyCode, SplitType } from "./enums.js";

export class Split {
  public userId: string;
  public amountMinor: number;

  constructor(params: { userId: string; amountMinor: number }) {
    this.userId = params.userId;
    this.amountMinor = params.amountMinor;
  }
}

export class Expense {
  public id: string;
  public groupId: string;
  public paidByUserId: string;
  public description: string;
  public amountMinor: number;
  public currency: CurrencyCode;
  public categoryId: string;
  public splitType: SplitType;
  public expenseDate: string;
  public subscriptionId: string | null;
  public billingPeriodKey: string | null;
  public splits: Split[];
  public createdAt: string;

  constructor(params: {
    id: string;
    groupId: string;
    paidByUserId: string;
    description: string;
    amountMinor: number;
    currency: CurrencyCode;
    categoryId: string;
    splitType: SplitType;
    expenseDate: string;
    subscriptionId: string | null;
    billingPeriodKey: string | null;
    splits: Split[];
    createdAt: string;
  }) {
    this.id = params.id;
    this.groupId = params.groupId;
    this.paidByUserId = params.paidByUserId;
    this.description = params.description;
    this.amountMinor = params.amountMinor;
    this.currency = params.currency;
    this.categoryId = params.categoryId;
    this.splitType = params.splitType;
    this.expenseDate = params.expenseDate;
    this.subscriptionId = params.subscriptionId;
    this.billingPeriodKey = params.billingPeriodKey;
    this.splits = params.splits.map((s) => new Split({ userId: s.userId, amountMinor: s.amountMinor }));
    this.createdAt = params.createdAt;
  }
}
