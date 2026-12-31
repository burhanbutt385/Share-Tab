# Viva Defense Guide (`SE-222L`)

**Project:** Personal Subscription & Bill Splitter Tracker  
**Student:** Muhammad Burhan Butt (`2025-S-SE-57`) · **Instructor:** Muhammad Khadim Hussain

This guide prepares direct, code-backed answers for all **six questions** listed in Section 4 of `SDA Project Guidelines PDF.pdf`.

---

## Q1. What architecture did you choose, why, and which class belongs to which layer?

**Architecture:** **3-Tier Layered Architecture** (Presentation → Business Logic → Data Access) enhanced with an in-process **Observer Event Bus** for notifications.

**Why this architecture:**
- Clear separation of concerns for a single-server domain combining recurring billing and group expense splitting.
- Much simpler to build, test, and maintain than microservices at this scale.
- Enforces the Golden Rule (each layer talks only to the layer directly below it through interfaces), verified automatically by `backend/tests/unit/architectureBoundaries.test.ts`.

**Layer-to-Class Mapping:**
- **Presentation Layer (I/O only — no business rules, no storage):**
  - Backend: `AuthController`, `SubscriptionController`, `GroupController`, `ExpenseController`, `SettlementController`, `ReportController`, `createApp`, `authMiddleware`, `errorMiddleware`.
  - Frontend: `App`, `AuthScreen`, `DashboardTab`, `SubscriptionsTab`, `GroupsTab`, `BalancesTab`, `ReportsTab`, `api/client.ts`.
- **Business Logic Layer (rules, validation, algorithms, patterns — no UI/Express, no concrete DB):**
  - Validators: `UserValidator`, `GroupValidator`, `SubscriptionValidator`, `ExpenseValidator`, `SettlementValidator`.
  - Patterns: `ISplitStrategy` (`EqualSplitStrategy`, `PercentageSplitStrategy`, `ExactSplitStrategy`, `ShareSplitStrategy`), `SplitStrategyFactory`, `SubscriptionFactory`, `DomainEventBus`, `RenewalReminderObserver`, `BalanceChangeObserver`, `EventAuditObserver`.
  - Calculators & Services: `BillingCycleCalculator`, `DebtSimplifier`, `PasswordTokenHelper`, `UserService`, `CategoryService`, `GroupService`, `SubscriptionService`, `ExpenseSplitService`, `SettlementService`, `SharedSubscriptionBillingService`, `ReminderService`, `NotificationService`, `ReportService`, `DemoSeedService`.
- **Data Access Layer (CRUD storage only):**
  - Interfaces: `IUserRepository`, `ICategoryRepository`, `IGroupRepository`, `ISubscriptionRepository`, `IExpenseRepository`, `ISettlementRepository`, `IReminderRepository`, `INotificationRepository`.
  - Concrete Implementations: `InMemory*Repository` (8 classes), `Sqlite*Repository` (8 classes), plus `DatabaseConnection` (Singleton).
- **Domain Models (properties/fields only):**
  - `User`, `Category`, `Group`, `Subscription`, `Expense`, `Split`, `Settlement`, `Reminder`, `Notification`.
- **Composition Root (Main / Wiring):**
  - `AppConfig` (Singleton), `container.ts`, `main.ts`.

---

## Q2. Give one concrete example of High Cohesion in your code.

Compare splitting an expense across **five small single-purpose classes** instead of one God class:
1. `Expense` & `Split` (`backend/src/models/Expense.ts`) — hold fields only.
2. `ExpenseValidator` (`backend/src/validators/ExpenseValidator.ts`) — validates group membership, positive amount, non-empty unique participants.
3. `PercentageSplitStrategy` (`backend/src/patterns/strategies/PercentageSplitStrategy.ts`) — computes rounding-safe basis-point shares only.
4. `ExpenseSplitService` (`backend/src/services/ExpenseSplitService.ts`) — orchestrates validation, strategy execution, repository save, and event publish.
5. `SqliteExpenseRepository` (`backend/src/repositories/sqlite/SqliteExpenseRepository.ts`) — runs SQL `INSERT`/`SELECT` only.

Each class has **one specific job and one reason to change** (SRP).

---

## Q3. How is Low (Loose) Coupling achieved in your project?

- Every Service declares its dependencies as **interfaces** (`IExpenseRepository`, `IGroupRepository`, `IDomainEventBus`, `ISplitStrategy`) and receives them through **Constructor Dependency Injection** (Dependency Inversion Principle).
- Focused per-aggregate interfaces (`IUserRepository`, `ISubscriptionRepository`, etc.) follow **Interface Segregation** so no service depends on methods it doesn't use.
- Automated proof: `backend/tests/unit/architectureBoundaries.test.ts` scans all source files and fails if any Service/Validator/Pattern imports `express`, `node:sqlite`, `repositories/sqlite`, or `repositories/memory`.

---

## Q4. What changes if storage or UI is switched?

- **Switching Storage (e.g., SQLite ↔ In-Memory ↔ PostgreSQL):**
  - Implement the `I*Repository` interfaces for the new engine and change **only one selection block in `backend/src/container.ts`** (already live-switchable via `STORAGE_MODE=memory` vs `STORAGE_MODE=sqlite`).
  - **Zero lines change** in Models, Validators, Patterns, Services, Controllers, or React UI.
  - Proven by `backend/tests/contract/repositorySwappability.test.ts` running the exact same end-to-end suite against both adapters.
- **Switching UI (e.g., React SPA → Console CLI or Mobile App):**
  - Build a new Presentation client calling either the Services directly or the REST endpoints.
  - **Zero lines change** in Business Logic or Data Access.

---

## Q5. Which design patterns did you use, where, and why?

1. **Strategy (`backend/src/patterns/strategies/`):** `ISplitStrategy` with `Equal`, `Percentage`, `Exact`, `Shares`. Swaps split algorithms at runtime without `if/else` chains in `ExpenseSplitService` (Open/Closed Principle).
2. **Observer (`backend/src/patterns/observers/`):** `DomainEventBus` notifies `RenewalReminderObserver`, `BalanceChangeObserver`, and `EventAuditObserver` when bills come due, expenses are created, or settlements are recorded—decoupling services from notification delivery.
3. **Factory (`backend/src/patterns/factories/`):** `SplitStrategyFactory` maps `SplitType` → `ISplitStrategy`; `SubscriptionFactory` initializes Personal vs. Shared `Subscription` objects consistently.
4. **Repository (`backend/src/repositories/`):** 8 `I*Repository` interfaces abstracting `InMemory*` and `Sqlite*` CRUD implementations.
5. **Singleton (`backend/src/config/`):** `AppConfig` and `DatabaseConnection` ensure one shared config source and one managed SQLite connection handle.

---

## Q6. What does each class in your project do? (Quick Reference)

- **Models (`src/models/`):** Pure data holders (`User`, `Category`, `Group`, `Subscription`, `Expense`, `Split`, `Settlement`, `Reminder`, `Notification`).
- **Validators (`src/validators/`):** Enforce domain invariants before business operations execute.
- **Strategies & Factories (`src/patterns/`):** Compute rounding-safe splits (`ISplitStrategy` × 4) and create strategy/subscription objects cleanly.
- **Observers (`src/patterns/observers/`):** Broadcast (`DomainEventBus`) and react to renewal, billing, expense, and settlement events.
- **Services (`src/services/`):** Implement use cases (`SubscriptionService`, `ExpenseSplitService`, `SettlementService`, `SharedSubscriptionBillingService`, `ReminderService`, `ReportService`, `GroupService`, `UserService`, `CategoryService`, `NotificationService`) plus pure calculators (`DebtSimplifier`, `BillingCycleCalculator`).
- **Repositories (`src/repositories/`):** Persist/retrieve entities in SQLite or Memory behind `I*Repository` interfaces.
- **Controllers (`src/presentation/controllers/`):** Thin HTTP adapters translating JSON requests to service calls and responses.
- **Composition Root (`src/container.ts`, `src/main.ts`):** Wires concrete dependencies and starts the server.

---

## 5-Minute Live Viva Demo Script

1. **Launch the app (1-click):**
   - Double-click `Launch-SubSplit-Tracker.exe` (serves both API and React UI at `http://localhost:3001` and opens your browser automatically).
   - *(Or run dev servers manually: Terminal 1 `cd backend; npm run dev`, Terminal 2 `cd frontend; npm run dev`.)*
2. **Click "Load Viva Demo Workspace"** → signs in as `burhan@demo.local` with 3 users, 1 group (`Hostel Roommates`), personal subscriptions, shared `Netflix Family 4K`, and pre-seeded chain debts (`Burhan -> Ali $50`, `Ali -> Sara $50`).
3. **Show Debt Simplification (`Balances & Settle` tab):** Toggle between Raw (2 debts) and Simplified (1 transfer: **Burhan → Sara $50**), then click **Record Settlement** to zero balances and trigger `BalanceChangeObserver`.
4. **Show Strategy Pattern (`Groups & Splits` tab):** Add a `$100.00` expense split **Equally** across 3 members → show exact cent distribution (`$33.34, $33.33, $33.33`), then add a **Shares** or **Percentage** split.
5. **Show Shared Subscription Auto-Dues (`Subscriptions` tab):** Click **Generate Due Shared Dues** → `Netflix Family 4K` generates a group expense automatically and advances `nextDueDate` by 1 month (clicking again creates 0 duplicates — idempotent!).
6. **Show Observer Feed & Reports (`Reports & Alerts` tab):** View spending by category, renewal reminders, and Observer notifications.
7. **Live Loose Coupling Proof:** Stop backend, restart with `$env:STORAGE_MODE="memory"; npm run dev` → header badge flips from `Adapter: sqlite` to `Adapter: memory`, full app works identically with zero code edits!
8. **Run Automated Proofs:** `cd backend; npm test` → shows all 19 tests green (Strategies, Debt Simplifier, Shared Billing, Architecture Boundaries, Dual-Repository Contract Suite, API Integration).
