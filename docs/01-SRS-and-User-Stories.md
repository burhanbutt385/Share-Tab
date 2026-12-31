# Software Requirements Specification (SRS) & User Stories

**Project:** Personal Subscription & Bill Splitter Tracker  
**Course:** SE-222L Software Design & Architecture · **Semester:** Fourth  
**Submitted by:** Muhammad Burhan Butt (`2025-S-SE-57`) · **Instructor:** Muhammad Khadim Hussain

---

## 1. Introduction & Purpose
People manage recurring personal subscriptions (streaming, music, gym, cloud software) alongside shared group expenses (roommates, family plans, trips). Existing tools address only one half: subscription trackers ignore group splitting, while bill splitters ignore recurring billing. This application combines both domains in a single 3-Tier Layered system that also generates recurring group dues for shared subscriptions automatically.

### 1.1 Scope Boundaries
- **In Scope:** User accounts & authentication, subscription CRUD (weekly/monthly/yearly cycles, amount, currency, category, due date), groups & memberships, shared expenses with 4 split methods, balance tracking, debt simplification, settlements, shared subscriptions with automatic cycle dues, renewal reminders & in-app notifications, spending/upcoming/balance reports.
- **Out of Scope:** Live payment gateways, bank account sync, OCR receipt scanning, real-time currency FX feeds.

---

## 2. User Personas & User Stories

### Persona A — Individual Subscriber
- **US-01:** As a user, I want to register and sign in so my subscriptions, groups, and notifications stay private to my account.
- **US-02:** As a user, I want to add, edit, pause/cancel, and delete subscriptions with billing cycle (`WEEKLY`, `MONTHLY`, `YEARLY`), amount, currency, category, and next due date so I never lose track of recurring spend.
- **US-03:** As a user, I want automatic renewal reminders before a due date so I can cancel or budget in time.
- **US-04:** As a user, I want monthly and yearly spend summaries and category breakdowns so I know where my recurring money goes.

### Persona B — Group Organizer / Payer
- **US-05:** As a group organizer, I want to create a group and add existing users as members so we can track shared costs together.
- **US-06:** As a payer, I want to record a group expense and split it **Equally**, by **Percentage**, by **Exact Amount**, or by **Shares**, with exact cent-level rounding, so every rupee/cent is accounted for fairly.
- **US-07:** As a group organizer, I want to link a recurring subscription (e.g., Family Netflix) to a group so each member's dues are generated automatically every billing cycle without double-charging.

### Persona C — Group Member
- **US-08:** As a group member, I want to see who owes whom and view **simplified debts** (e.g., A owes B and B owes C → A pays C directly) so our group settles in the fewest transfers.
- **US-09:** As a group member, I want to record a settlement payment and receive balance-change notifications so everyone agrees on updated balances.
- **US-10:** As a user, I want an outstanding balances and upcoming bills report so I can plan upcoming cash flow.

---

## 3. Functional Requirements

| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-01** | User Account Management | Register (unique email, hashed password), login (signed bearer token), list/lookup users for group membership. |
| **FR-02** | Category Management | Default categories (Streaming, Music, Utilities, Software, Fitness, Food, Rent, General) plus custom user categories. |
| **FR-03** | Subscription CRUD | Create, list, update, pause/resume, and delete subscriptions with name, `amountMinor`, currency, `billingCycle`, `nextDueDate`, `categoryId`, and `reminderDaysBefore`. |
| **FR-04** | Shared Subscriptions | Optional `groupId`, `payerUserId`, `splitType`, and `splitInputs` link a subscription to a group. |
| **FR-05** | Auto-Generate Shared Subscription Dues | Processing due subscriptions creates a group `Expense` + `Split`s via the configured `ISplitStrategy`, advances `nextDueDate`, and enforces idempotency per `(subscriptionId, dueDate)`. |
| **FR-06** | Group Management | Create group, add/remove members (prevent removing members with non-zero balance), list groups for a user. |
| **FR-07** | Four-Way Expense Splitting | Support `EQUAL`, `PERCENTAGE`, `EXACT`, and `SHARES` strategies; enforce `sum(splits) === expense.amountMinor`. |
| **FR-08** | Who-Owes-Whom Balances | Compute per-member net balances (`paid - owed + settlementsPaid - settlementsReceived`) and pairwise raw balances. |
| **FR-09** | Debt Simplification | Reduce group net balances to minimum direct transfers (`A->B` & `B->C` becomes `A->C`). |
| **FR-10** | Settlements | Record a settlement between two group members (`amountMinor > 0`), updating balances immediately and emitting a `BalanceChanged` event. |
| **FR-11** | Renewal Reminders | Evaluate subscriptions due within `reminderDaysBefore`, deduplicate per cycle, persist `Reminder`, and notify observers. |
| **FR-12** | Notifications | Store and serve in-app notifications triggered by Observer listeners (due reminders, expense splits, settlements, shared subscription billing); support mark-as-read. |
| **FR-13** | Reports | Produce: (1) Spending by category (normalized monthly/yearly + expenses), (2) Upcoming bills in next `N` days, (3) Outstanding balances across all groups. |

---

## 4. Non-Functional Requirements

| ID | Quality Attribute | Specification |
| :--- | :--- | :--- |
| **NFR-01** | **Arithmetic Accuracy** | All money stored and calculated as integer minor units; zero floating-point rounding drift across any split or balance. |
| **NFR-02** | **Maintainability & High Cohesion** | Strict single-responsibility classes: separate Models, Validators, Services, Strategies, Factories, Observers, Repositories, and Controllers. |
| **NFR-03** | **Low Coupling & Swappability** | Services depend exclusively on `I*Repository` and pattern interfaces injected via constructor; switching `InMemory` ↔ `SQLite` touches only `container.ts`. |
| **NFR-04** | **Testability** | Core business logic runs in Vitest in milliseconds without starting Express or a browser. |
| **NFR-05** | **Security** | Passwords salted and hashed via `scrypt`; bearer tokens HMAC-SHA256 signed with timing-safe verification; input validated before persistence. |
| **NFR-06** | **Usability** | Responsive web interface with live split validation, instant demo data seeding, and clear currency formatting. |
