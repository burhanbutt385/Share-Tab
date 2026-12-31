import type { DomainEvent, INotificationObserver } from "./DomainEvent.js";

/** Bounded ring-buffer audit observer (prevents unbounded RAM growth) */
export class EventAuditObserver implements INotificationObserver {
  private readonly history: Array<{ event: DomainEvent; recordedAt: string }> = [];

  constructor(private readonly maxEntries = 200) {}

  onEvent(event: DomainEvent): void {
    if (this.history.length >= this.maxEntries) {
      this.history.shift();
    }
    this.history.push({ event, recordedAt: new Date().toISOString() });
  }

  getHistory(): ReadonlyArray<{ event: DomainEvent; recordedAt: string }> {
    return this.history;
  }
}
