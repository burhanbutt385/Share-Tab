# Design Pattern Justification

**Project:** Personal Subscription & Bill Splitter Tracker (`SE-222L`)

This project applies **five design patterns** specified in the proposal, each addressing a concrete architectural problem rather than being added artificially.

---

## 1. Strategy Pattern *(Core Pattern)*
- **Where Used:** `backend/src/patterns/strategies/`
  - Interface: `ISplitStrategy`
  - Concrete Implementations: `EqualSplitStrategy`, `PercentageSplitStrategy`, `ExactSplitStrategy`, `ShareSplitStrategy`
  - Context: `ExpenseSplitService`
- **Problem Solved:** Group expenses can be divided four different ways, each with distinct validation and rounding-safe remainder logic. Hardcoding `if/else` or `switch` branches inside `ExpenseSplitService` violates Open/Closed and makes testing individual split algorithms brittle.
- **Why Strategy:** Encapsulates each split algorithm in its own cohesive class sharing a single contract `calculate(totalMinor, inputs): SplitShare[]`. Adding a 5th split method (e.g., `AdjustmentSplitStrategy`) requires zero edits to `ExpenseSplitService`.
- **SOLID Link:** Open/Closed Principle (OCP), Liskov Substitution Principle (LSP), Single Responsibility Principle (SRP).

---

## 2. Observer Pattern
- **Where Used:** `backend/src/patterns/observers/`
  - Subject Interface & Bus: `IDomainEventBus`, `DomainEventBus`
  - Observer Interface: `INotificationObserver`
  - Concrete Observers: `RenewalReminderObserver`, `BalanceChangeObserver`, `InAppNotificationObserver`
- **Problem Solved:** Multiple domain actions (expense creation, settlement recording, upcoming subscription due date, shared subscription auto-billing) must notify users. Calling notification/email/logging logic directly inside `SubscriptionService`, `ExpenseSplitService`, and `SettlementService` creates tight coupling and Bloated Services.
- **Why Observer:** Services publish typed domain events (`SUBSCRIPTION_DUE_SOON`, `SHARED_SUBSCRIPTION_BILLED`, `EXPENSE_CREATED`, `SETTLEMENT_RECORDED`) to `IDomainEventBus`. Registered observers react independently. Adding an Email or Push observer later only registers a new subscriber in `container.ts`.
- **SOLID Link:** Open/Closed Principle (OCP), Dependency Inversion Principle (DIP).

---

## 3. Factory Pattern
- **Where Used:** `backend/src/patterns/factories/`
  - `SplitStrategyFactory` — resolves a `SplitType` enum into the matching `ISplitStrategy` instance.
  - `SubscriptionFactory` — builds a properly initialized `Subscription` entity (Personal vs. Shared with validated billing-cycle defaults and initial `nextDueDate`).
- **Problem Solved:** Services and controllers should not know which concrete strategy class or initialization defaults correspond to a given `SplitType` or `SubscriptionType`.
- **Why Factory:** Centralizes object creation logic in one place, preventing scattered `new` calls across services and keeping instantiation rules consistent and testable.
- **SOLID Link:** Single Responsibility Principle (SRP), Dependency Inversion Principle (DIP).

---

## 4. Repository Pattern
- **Where Used:** `backend/src/repositories/`
  - Interfaces (`interfaces/`): `IUserRepository`, `ICategoryRepository`, `IGroupRepository`, `ISubscriptionRepository`, `IExpenseRepository`, `ISettlementRepository`, `IReminderRepository`, `INotificationRepository`
  - Implementations: `memory/InMemory*Repository` (8 classes) and `sqlite/Sqlite*Repository` (8 classes)
- **Problem Solved:** Mixing SQL queries or storage maps into Services couples business logic directly to a database engine and makes unit testing slow or fragile.
- **Why Repository:** Hides all CRUD persistence behind focused per-aggregate interfaces (**Interface Segregation**). Switching from `InMemory` to `SQLite` (or adding `PostgreSQL`) requires changing **only** `container.ts`.
- **SOLID Link:** Interface Segregation Principle (ISP), Dependency Inversion Principle (DIP), Liskov Substitution Principle (LSP).

---

## 5. Singleton Pattern
- **Where Used:** `backend/src/config/`
  - `AppConfig` — single shared runtime configuration (port, `storageMode`, `dbPath`, token secret).
  - `DatabaseConnection` — single managed SQLite database connection instance with schema initialization (`CREATE TABLE IF NOT EXISTS ...`) and foreign-key enforcement (`PRAGMA foreign_keys = ON`).
- **Problem Solved:** Opening multiple unmanaged database connections or reading inconsistent environment config across modules causes file locking issues and configuration drift.
- **Why Singleton:** Guarantees one shared configuration source and one controlled SQLite connection handle across all `Sqlite*Repository` instances, with a clean `resetForTests()` hook for isolated testing.
