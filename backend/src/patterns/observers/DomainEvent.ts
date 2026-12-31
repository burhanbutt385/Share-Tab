import type { CurrencyCode } from "../../models/index.js";

export type DomainEvent =
  | {
      type: "SUBSCRIPTION_DUE_SOON";
      userId: string;
      subscriptionId: string;
      subscriptionName: string;
      dueDate: string;
      amountMinor: number;
      currency: CurrencyCode;
    }
  | {
      type: "SHARED_SUBSCRIPTION_BILLED";
      subscriptionName: string;
      groupId: string;
      memberIds: string[];
      billingPeriodKey: string;
      amountMinor: number;
      currency: CurrencyCode;
    }
  | {
      type: "EXPENSE_CREATED";
      groupId: string;
      description: string;
      paidByUserId: string;
      participantIds: string[];
      amountMinor: number;
      currency: CurrencyCode;
    }
  | {
      type: "SETTLEMENT_RECORDED";
      groupId: string;
      fromUserId: string;
      toUserId: string;
      amountMinor: number;
      currency: CurrencyCode;
    };

/** Observer Pattern interface */
export interface INotificationObserver {
  onEvent(event: DomainEvent): Promise<void> | void;
}

/** Subject interface decoupled from concrete observers */
export interface IDomainEventBus {
  subscribe(observer: INotificationObserver): void;
  publish(event: DomainEvent): Promise<void>;
}

export function formatMinorCurrency(amountMinor: number, currency: CurrencyCode): string {
  return `${currency} ${(amountMinor / 100).toFixed(2)}`;
}
