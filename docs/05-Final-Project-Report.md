# Final Project Report: Personal Subscription & Bill Splitter Tracker

**University / Department:** UET NC, CS · **Course:** SE-222L Software Design & Architecture (Semester 4)  
**Submitted by:** Muhammad Burhan Butt (`2025-S-SE-57`)  
**Instructor / Supervisor:** Muhammad Khadim Hussain  
**Date:** December 2026

---

## 1. Executive Summary
The **Personal Subscription & Bill Splitter Tracker** solves the gap between personal recurring-subscription trackers and group bill-splitting apps in a single 3-Tier Layered TypeScript/React application. Users track weekly, monthly, and yearly subscriptions with renewal reminders, split group bills via four rounding-safe algorithms (Equal, Percentage, Exact, Shares), simplify multi-person debts into minimum transfers, automatically generate group dues for shared subscriptions, and inspect spending and balance reports.

---

## 2. Requirements & Scope Traceability

Full requirements and personas are documented in [01-SRS-and-User-Stories.md](01-SRS-and-User-Stories.md).

| Proposal Objective | Implemented Modules | Verified By |
| :--- | :--- | :--- |
| 1. Subscription management & reminders | `SubscriptionService`, `BillingCycleCalculator`, `ReminderService`, `SubscriptionsTab` | `sharedBillingAndReminders.test.ts`, `api.test.ts` |
| 2. 4-way rounding-safe group splitting | `ISplitStrategy` (×4), `SplitStrategyFactory`, `ExpenseSplitService`, `GroupsTab` | `splitStrategies.test.ts`, `api.test.ts` |
| 3. Balances, debt simplification & settlements | `DebtSimplifier`, `SettlementService`, `BalancesTab` | `debtSimplifier.test.ts`, `repositorySwappability.test.ts` |
| 4. Automatic shared-subscription dues | `SharedSubscriptionBillingService`, idempotency key `(subscriptionId, billingPeriodKey)` | `sharedBillingAndReminders.test.ts`, `api.test.ts` |
| 5. Category, upcoming & balance reports | `ReportService`, `DashboardTab`, `ReportsTab` | `repositorySwappability.test.ts`, `api.test.ts` |
| 6. Layered architecture & design patterns | 3-Tier Layers, 5 GoF/Enterprise Patterns, Constructor DI | `architectureBoundaries.test.ts`, `repositorySwappability.test.ts` |

---

## 3. Architecture, UML Diagrams & Design Principles

- **Architecture & ADRs:** [02-Architecture-and-ADRs.md](02-Architecture-and-ADRs.md)
- **Design Pattern Justifications (Strategy, Observer, Factory, Repository, Singleton):** [03-Pattern-Justification.md](03-Pattern-Justification.md)
- **UML & ER Diagrams (`docs/diagrams/`):**
  - Use Case Diagram: [use-case.mmd](diagrams/use-case.mmd)
  - Class Diagram: [class-diagram.mmd](diagrams/class-diagram.mmd)
  - Sequence Diagrams: [sequence-expense-split.mmd](diagrams/sequence-expense-split.mmd), [sequence-debt-settlement.mmd](diagrams/sequence-debt-settlement.mmd), [sequence-shared-subscription.mmd](diagrams/sequence-shared-subscription.mmd)
  - Activity Diagram: [activity-split-and-debt.mmd](diagrams/activity-split-and-debt.mmd)
  - Component Diagram: [component-diagram.mmd](diagrams/component-diagram.mmd)
  - Entity-Relationship Diagram: [er-diagram.mmd](diagrams/er-diagram.mmd)

### Guidelines Alignment Note
Per `SDA Project Guidelines` (§1 & §3), all business validation was isolated into dedicated `*Validator` classes inside the **Business Logic Layer** rather than the Presentation layer, keeping Presentation strictly limited to input parsing and display.

---

## 4. Core Technical Algorithms

1. **Zero-Float Currency Math & Remainder Distribution:** All amounts are stored as integer minor units (`amountMinor`). `EqualSplitStrategy` distributes remainder cents deterministically; `PercentageSplitStrategy` (integer basis points, `10000 = 100.00%`) and `ShareSplitStrategy` use integer Hamilton Largest Remainder Method so `sum(splits) === totalMinor` always holds.
2. **Minimum-Transfer Debt Simplification:** `DebtSimplifier` nets all expenses and settlements per group member and greedily matches the largest debtor with the largest creditor, turning chains like `A → B → C` into a single `A → C` transfer and canceling closed cycles completely.
3. **Idempotent Cycle Billing & Safe Date Rollover:** `BillingCycleCalculator` clamps month-end and leap-year transitions (`Jan 31 → Feb 28/29`), while `SharedSubscriptionBillingService` checks `(subscriptionId, billingPeriodKey)` before generating expenses so repeated runs never double-bill.

---

## 5. Verification & Test Results

| Suite | Scope | Result |
| :--- | :--- | :--- |
| `backend/tests/unit/splitStrategies.test.ts` | All 4 split strategies, rounding conservation, invalid inputs | 7 / 7 passed |
| `backend/tests/unit/debtSimplifier.test.ts` | `A→B→C` simplification, closed cycles, 5-person conservation | 3 / 3 passed |
| `backend/tests/unit/sharedBillingAndReminders.test.ts` | Date rollover, idempotent shared dues, lead-time reminders, observers | 3 / 3 passed |
| `backend/tests/unit/architectureBoundaries.test.ts` | Static import check enforcing 3-Tier layer isolation | 3 / 3 passed |
| `backend/tests/contract/repositorySwappability.test.ts` | Full domain suite executed identically on `InMemory` and `SQLite` | 2 / 2 passed |
| `backend/tests/integration/api.test.ts` | Full REST API workflow + static React SPA serving via `supertest` | 1 / 1 passed |
| `backend/tests/integration/security.test.ts` | IDOR (`403`), `HttpOnly` cookie & logout, expired tokens, currency mismatch, rate limit (`429`), security headers, prod secret check | 5 / 5 passed |
| `frontend/src/types.test.ts` & `AuthScreen.test.tsx` | Frontend currency utilities & Auth screen demo toggle | 4 / 4 passed |
| Live `.exe` Smoke Test (`Launch-SubSplit-Tracker.exe`) | Booted API + React UI under both `--sqlite` and `--memory` with Windows Job Object cleanup | Passed |
| TypeScript & ESLint (`backend` + `frontend`) | Strict typecheck, lint, and production Vite/TSC builds | 0 errors |

---

## 6. Recommended 10-Slide Presentation Outline

1. **Title & Problem Statement:** Fragmentation between subscription trackers and bill splitters.
2. **Objectives & Scope:** In-scope features vs. deliberate out-of-scope boundaries.
3. **3-Tier Layered Architecture:** Diagram + Golden Rule + Composition Root.
4. **High Cohesion & Low Coupling (SOLID):** Separate Model/Validator/Service/Repository classes + Constructor DI.
5. **Core Pattern — Strategy (`ISplitStrategy`):** 4 split algorithms & integer rounding conservation.
6. **Supporting Patterns:** Observer (`DomainEventBus`), Factory, Repository, Singleton.
7. **Core Algorithms:** Debt Simplification (`A→B→C ⇒ A→C`) & Idempotent Shared Billing.
8. **UML & Data Model:** Class Diagram + ER Diagram highlights.
9. **Testing & Live Swappability Proof:** 22 automated tests + `memory` ↔ `sqlite` toggle.
10. **Live Demo & Q&A:** Walkthrough using [04-Viva-Defense-Guide.md](04-Viva-Defense-Guide.md).
