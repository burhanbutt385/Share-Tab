# Personal Subscription & Bill Splitter Tracker

**Course:** Software Design & Architecture (`SE-222L`) · UET NC, CS  
**Student:** Muhammad Burhan Butt (`2025-S-SE-57`) · **Instructor:** Muhammad Khadim Hussain

A 3-Tier Layered full-stack application that unifies personal subscription tracking, four-way group bill splitting, debt simplification, automatic shared-subscription dues, renewal reminders, and financial reports.

## Architecture & Design Patterns

- **3-Tier Layered Architecture:** Presentation (React + thin Express controllers) → Business Logic (Services + Validators + Patterns) → Data Access (`I*Repository` + `Sqlite*` / `InMemory*` adapters).
- **Design Patterns:** Strategy (`ISplitStrategy` × 4), Observer (`DomainEventBus` + `INotificationObserver` × 3), Factory (`SplitStrategyFactory`, `SubscriptionFactory`), Repository (`I*Repository` × 8), Singleton (`AppConfig`, `DatabaseConnection`).

## Quick Start

### Option A — One-Click Windows Launcher (Recommended)
Double-click `Launch-SubSplit-Tracker.exe` in this folder. It starts the backend (serving both the API and built React UI at `http://localhost:3001`), opens your browser automatically, and stops the server cleanly when you close the window.

```powershell
# Or launch in In-Memory mode to live-demo Loose Coupling:
.\Launch-SubSplit-Tracker.exe --memory
```

### Option B — Dev Servers (Hot Reload)
```powershell
# Backend (port 3001, SQLite by default)
cd backend
npm install
npm run dev

# Switch storage backend to prove Loose Coupling (0 service/UI changes):
$env:STORAGE_MODE="memory"; npm run dev

# Run backend tests (unit, contract, integration)
cd backend
npm test

# Frontend (port 5173)
cd frontend
npm install
npm run dev
```

## Documentation

- [SRS & User Stories](docs/01-SRS-and-User-Stories.md)
- [Architecture & ADRs](docs/02-Architecture-and-ADRs.md)
- [Design Pattern Justification](docs/03-Pattern-Justification.md)
- [UML & ER Diagrams](docs/diagrams/)
- [Viva Defense Guide](docs/04-Viva-Defense-Guide.md)
