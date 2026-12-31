# 00 — System Overview

> **Status:** living document. Update this file when the architecture changes.
> Related docs: [01-frontend.md](01-frontend.md), [02-backend.md](02-backend.md),
> [03-sync.md](03-sync.md)
> Decisions: [ADR-0001](adr/ADR-0001-custom-sync.md),
> [ADR-0002](adr/ADR-0002-per-component-releases.md),
> [ADR-0003](adr/ADR-0003-feature-based-structure.md)

## What CarPlanner is

CarPlanner is a cross-platform application for managing car expenses:
refueling, maintenance, repairs, average fuel consumption, and service
reminders. It is designed for a single user with one or more cars. The
Flutter client targets Android, Windows, and Linux. The app is used in
conditions with unstable or no network, which shapes the offline-first
architecture.

## High-level architecture (target)

```mermaid
flowchart LR
    subgraph Client["Flutter app (client)"]
        UI["UI screens"] --> Providers["Riverpod providers / state"]
        Providers --> Repo["Repositories"]
        Repo --> Drift[("Local DB (Drift / SQLite)")]
        Sync["SyncService"] --> Drift
        Sync --> Api["API client"]
    end
    subgraph Server["Node.js backend"]
        Routes["Express routes"] --> Controllers --> Services
        Services --> Models["Sequelize models"] --> PG[("PostgreSQL")]
    end
    Api -->|"HTTPS + JWT"| Routes
```

**Status note:** the diagram shows the _target_ architecture. The client is
currently a static HomeScreen stub — no local database, no Riverpod, no sync
(see [01-frontend.md](01-frontend.md) and [03-sync.md](03-sync.md)). The backend
has a working auth flow (register + login, JWT issuance, error-code contract)
and follows the feature-based layout with the error-code registry in
`shared/errors/` (#31). The first data feature (fuel records, #24) is
implemented: migrations are the single source of schema truth, the
`?carId=` list filter is added by #43. Unknown and code-less errors resolve
to the registered `INTERNAL_SERVER_ERROR` fallback instead of leaking the
raw message (#35).

## Core architectural principles

1. **Offline-first (target).** The local database (Drift) will be the
   primary data source for reads; the server will be a sync target, not a
   dependency for basic flows. Not implemented yet — see
   [03-sync.md](03-sync.md) and ADR-0001.
2. **Custom sync layer** over a known off-the-shelf solution (PowerSync),
   chosen for control and simplicity of our scale. See ADR-0001.
3. **Per-component releases.** Frontend and backend version and release
   independently (release-please, path-scoped). See ADR-0002.
4. **Feature-based code structure.** Backend code lives under
   `src/features/<feature>/` with colocated `tests/`; `shared/` holds only
   cross-feature code (including a central error-code registry in
   `shared/errors/`). See ADR-0003 and [02-backend.md](02-backend.md).
5. **Business logic on the server.** All calculations (fuel consumption,
   reminder status) are computed server-side; the client renders results.
6. **English as the project language.** Code, comments, docs, commits and
   issues are written in English (see
   [CONTRIBUTING.md](../../CONTRIBUTING.md)).

## Decisions already made

Decisions that are fixed and recorded — new contributors should treat them
as given, not propose them again:

- **FVM for Flutter SDK versioning.** The version is pinned in
  `frontend/.fvmrc`, which is the single source of truth for local
  development and CI. See [01-frontend.md](01-frontend.md).
- **Path-scoped release-please config.** Backend and frontend version and
  release independently. See ADR-0002 and
  [CONTRIBUTING.md](../../CONTRIBUTING.md).
- **Custom sync layer** instead of an off-the-shelf sync engine. See
  ADR-0001 and [03-sync.md](03-sync.md).
- **Feature-based code structure** for both backend and frontend. See
  ADR-0003.

## Components and responsibilities

| Component  | Tech                   | Responsibility                                                                   | Status                                              |
| ---------- | ---------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------- |
| Client app | Flutter                | static UI stub (HomeScreen); planned: Riverpod state, Drift storage, sync client | stub                                                |
| API        | Node.js + Express      | auth (implemented), business logic, CRUD, statistics                             | partial (feature-based, #31; fuel records #24, #43) |
| Database   | PostgreSQL (Sequelize) | persistent server-side storage, migrations                                       | implemented (fuel records, #24)                     |
| Sync layer | custom (ADR-0001)      | UI → Drift → SyncService → API                                                   | planned                                             |

## Feature roadmap (map of issues)

- #22/#23 — architecture docs (merged)
- #31 — backend restructure to feature-based layout, incl. shared error
  registry (prerequisite for #24)
- #24 — fuel record model (UUID, `updated_at`, `deleted_at` — sync-ready),
  CRUD, first API contract in `docs/api/` — **done (backend-v0.4.0)**
- #43 — follow-up: `?carId=` list filter for fuel-records (FK for cars —
  future work)
- #29/#30 — client auth flow, JWT in secure storage
- #25 — fuel consumption calculation endpoint
- #26 — HomeScreen fuel card consumes real API (replaces hardcoded counters)
- #27 — CI pipeline runs backend tests against a real PostgreSQL service
  (already used locally; #27 reproduces the setup in the pipeline)
- #55 — custom sync layer: server delta endpoints, SyncService, conflict
  handling (design: 03-sync.md, ADR-0001; client part waits for local
  Drift storage)
- #56 — local-first client storage: Drift database, repositories, fuel
  feature (prerequisite for #55)
- #28 — service reminders (backlog)

## Conventions

- Branches: `type/<issue#>-<short-name>` (e.g., `feature/24-fuel-record-model`,
  `docs/22-architecture-docs`).
- Commits: Conventional Commits — the full list of types and scope rules
  lives in [CONTRIBUTING.md](../../CONTRIBUTING.md); `docs:`, `ci:` and
  `refactor:` do not trigger releases.
- Issues: Feature template for features, Task template for tasks.
- Sync-ready schema conventions for new tables: UUID primary key,
  `user_id`, `car_id`, `created_at`/`updated_at` (UTC), `deleted_at`
  (soft delete). See [03-sync.md](03-sync.md) for the sync model.
- API contracts live in `docs/api/`, one file per feature, added together
  with the feature (#24 onwards).
- Successful API responses wrap the payload in `data`; errors use flat
  `{ error, message }` — see the response/error contract in
  [02-backend.md](02-backend.md).
