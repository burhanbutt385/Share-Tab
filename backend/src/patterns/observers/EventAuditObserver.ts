import type { DomainEvent, INotificationObserver } from "./DomainEvent.js";

/** Lightweight audit observer proving multiple independent observers can subscribe to the bus */
export class EventAuditObserver implements INotificationObserver {
  private readonly history: Array<{ event: DomainEvent; recordedAt: string }> = [];

  onEvent(event: DomainEvent): void {
    this.history.push({ event, recordedAt: new Date().toISOString() });
  }

  getHistory(): ReadonlyArray<{ event: DomainEvent; recordedAt: string }> {
    return this.history;
  }
}
