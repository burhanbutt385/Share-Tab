# Architecture & Architecture Decision Records (ADRs)

**Project:** Personal Subscription & Bill Splitter Tracker (`SE-222L`)  
**Student:** Muhammad Burhan Butt (`2025-S-SE-57`) · **Instructor:** Muhammad Khadim Hussain

---

## 1. Architectural Style: 3-Tier Layered Architecture (with Observer Events)

The system follows a strict **3-Tier Layered Architecture** where each layer has a single responsibility and communicates only with the layer directly beneath it through **interfaces**:

1. **Presentation Layer (`backend/src/presentation/`, `frontend/src/`):**
   - Takes user input (HTTP requests / React UI forms) and formats/displays output.
   - Contains **no business rules** and **no data storage code**.
2. **Business Logic Layer (`backend/src/validators/`, `backend/src/patterns/`, `backend/src/services/`):**
   - Owns all domain rules, validation (`*Validator` classes), split strategies, debt simplification, billing rollover, reminders, reports, and domain events.
   - Depends **only** on `models/` and `repositories/interfaces/` — never on SQLite, In-Memory maps, or Express.
3. **Data Access Layer (`backend/src/repositories/`):**
   - Implements `I*Repository` interfaces for CRUD persistence only.
   - Contains **no business rules** and **no UI code**.
4. **Shared Domain Models (`backend/src/models/`):**
   - Pure entity classes holding data fields/properties only (Build Order Step 1).
5. **Composition Root (`backend/src/container.ts`, `backend/src/main.ts`):**
   - The single wiring point that reads `AppConfig` and injects concrete repositories, validators, strategies, factories, observers, and services via constructor dependency injection.

---

## 2. Architecture Decision Records

### ADR-01: 3-Tier Layered Architecture over Microservices
- **Status:** Accepted
- **Context:** The application serves personal subscription tracking, group bill splitting, and reporting at single-server scale for an individual semester project.
- **Decision:** Use a modular 3-Tier Layered Architecture with an in-process Observer event bus for reminders and balance notifications.
- **Consequences:** Clear separation of concerns, zero distributed-systems failure modes, fast unit testing, and easy migration to separate services later if scale demands it.

### ADR-02: TypeScript for Compile-Time Interfaces & Constructor DI
- **Status:** Accepted
- **Context:** SDA Project Guidelines mandate Low Coupling via Interfaces (`I*Repository`, `ISplitStrategy`, `INotificationObserver`) and High Cohesion via dedicated classes.
- **Decision:** Use strict TypeScript on both backend (Node.js/Express) and frontend (React/Vite).
- **Consequences:** Compile-time enforcement of interface contracts, `private readonly` encapsulation, and clear OOP traceability from UML Class Diagrams to code.

### ADR-03: Validation in Dedicated Business-Layer Validators
- **Status:** Accepted
- **Context:** The original proposal casually grouped validation with Presentation, whereas the SDA Project Guidelines place validation explicitly in the Business Logic Layer (Build Order Step 3).
- **Decision:** All domain invariants (positive amounts, valid cycles, split sums, group membership) live in dedicated `*Validator` classes called by Services. Presentation handles only HTTP/JSON transport and UI formatting.
- **Consequences:** Validation rules are enforced consistently regardless of whether the system is driven by React, REST API, CLI, or tests.

### ADR-04: Integer Minor Units for All Monetary Calculations
- **Status:** Accepted
- **Context:** IEEE-754 floating-point math causes rounding drift (`0.1 + 0.2 !== 0.3`, `$100 / 3` losing a cent).
- **Decision:** Store and calculate all amounts as integer minor units (`amountMinor`, e.g., cents/paisa) and distribute split remainders deterministically (equal-split remainder / Hamilton largest-remainder method).
- **Consequences:** Exact cent-level conservation (`sum(splits) === expense.amountMinor`) in all four split strategies.

### ADR-05: Dual Repository Adapters (`InMemory` + Built-in `node:sqlite`)
- **Status:** Accepted
- **Context:** The viva explicitly tests *"What changes if storage or UI is switched?"* and lab environments may lack a running PostgreSQL service.
- **Decision:** Implement every `I*Repository` interface twice — `InMemory*Repository` and `Sqlite*Repository` (using Node 24's built-in `node:sqlite` with zero native compilation), selectable via `STORAGE_MODE=sqlite|memory` in `container.ts`. A PostgreSQL adapter can be added behind the exact same interfaces without changing a single Service.
- **Consequences:** Zero-setup local/viva persistence, millisecond unit/contract tests, and a live 1-line proof of Loose Coupling.
