import type { DomainEvent, IDomainEventBus, INotificationObserver } from "./DomainEvent.js";

/** Subject implementation broadcasting domain events to registered observers */
export class DomainEventBus implements IDomainEventBus {
  private readonly observers: INotificationObserver[] = [];

  subscribe(observer: INotificationObserver): void {
    this.observers.push(observer);
  }

  async publish(event: DomainEvent): Promise<void> {
    for (const observer of this.observers) {
      await observer.onEvent(event);
    }
  }
}
