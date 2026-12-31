import type { BillingCycle, CurrencyCode, SplitInput, SplitType } from "./enums.js";

export class Subscription {
  public id: string;
  public userId: string;
  public name: string;
  public amountMinor: number;
  public currency: CurrencyCode;
  public billingCycle: BillingCycle;
  public nextDueDate: string;
  public categoryId: string;
  public reminderDaysBefore: number;
  public active: boolean;
  public groupId: string | null;
  public payerUserId: string | null;
  public splitType: SplitType | null;
  public splitInputs: SplitInput[] | null;
  public createdAt: string;

  constructor(params: {
    id: string;
    userId: string;
    name: string;
    amountMinor: number;
    currency: CurrencyCode;
    billingCycle: BillingCycle;
    nextDueDate: string;
    categoryId: string;
    reminderDaysBefore: number;
    active: boolean;
    groupId: string | null;
    payerUserId: string | null;
    splitType: SplitType | null;
    splitInputs: SplitInput[] | null;
    createdAt: string;
  }) {
    this.id = params.id;
    this.userId = params.userId;
    this.name = params.name;
    this.amountMinor = params.amountMinor;
    this.currency = params.currency;
    this.billingCycle = params.billingCycle;
    this.nextDueDate = params.nextDueDate;
    this.categoryId = params.categoryId;
    this.reminderDaysBefore = params.reminderDaysBefore;
    this.active = params.active;
    this.groupId = params.groupId;
    this.payerUserId = params.payerUserId;
    this.splitType = params.splitType;
    this.splitInputs = params.splitInputs ? params.splitInputs.map((i) => ({ ...i })) : null;
    this.createdAt = params.createdAt;
  }
}
