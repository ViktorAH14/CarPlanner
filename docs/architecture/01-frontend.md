# 01 — Frontend

> **Status:** living document. Update when the frontend architecture changes.
> Related docs: [00-overview.md](00-overview.md), [03-sync.md](03-sync.md)
> Decisions: [ADR-0001](adr/ADR-0001-custom-sync.md) (offline-first client),
> [ADR-0003](adr/ADR-0003-feature-based-structure.md) (feature-based layout)

## Stack

| Concern          | Choice                                                                                |
| ---------------- | ------------------------------------------------------------------------------------- |
| Framework        | Flutter (Material Design 3), targets Android, Windows, Linux                          |
| SDK management   | FVM, version pinned in `frontend/.fvmrc` (single source of truth, same version in CI) |
| State management | Riverpod — planned, not yet introduced                                                |
| Local storage    | Drift (SQLite) — planned, not yet introduced                                          |
| Auth storage     | secure storage — planned, not yet introduced                                          |
| Tests            | `flutter test` via FVM; all widget tests must pass before merge                       |

## Current state

The frontend is a **static UI stub**:

- `main.dart` → `app.dart` → `HomeScreen`.
- `app.dart` builds a `MaterialApp` with Material 3 (`colorSchemeSeed: Colors.blue`).
- `HomeScreen` renders a header, three stat cards (Fuel / Service / Repair
  and other) with **hardcoded counters** (`3 / 0 / 1`), and an
  "Add record" button that only shows a "Feature under development" snackbar.
- There is no state management, no navigation, no local storage, no API
  client. Auth flow is not implemented (#29, #30).

This is deliberate: the client will grow around the offline-first core,
so local storage and repositories come before the sync layer
(see [03-sync.md](03-sync.md)).

## Layers (target vs now)

```mermaid
flowchart TB
    subgraph Target["Target layers"]
        direction TB
        UI["UI screens"] --> Providers["Riverpod providers"]
        Providers --> Repo["Repositories"]
        Repo --> Drift[("Drift / SQLite (local-first)")]
        Repo --> Api["API client"]
        Api --> Backend["Backend API"]
        Sync["SyncService"] --> Drift
        Sync --> Api
    end
    subgraph Now["Now"]
        Stub["HomeScreen (static stub)"]
    end
```

- **Target:** UI reads through providers from repositories; repositories
  are the only writers of Drift; SyncService is the only network writer for
  data changes ([03-sync.md](03-sync.md)).
- **Now:** only the UI layer exists, as a static stub. Providers,
  repositories, Drift and the API client appear with the issues in the
  build order below.

## Target code structure (feature-based)

The client follows the same feature-based principle as the backend
(ADR-0003): everything belonging to one feature lives in one folder.
`lib/shared/` holds only code used by two or more features.

```text
frontend/lib/
  features/
    auth/                     # planned: #29, #30
      screens/                # login screen
      providers/              # authProvider (Riverpod)
      services/
    home/
      screens/                # HomeScreen (exists)
      widgets/                # stat cards, action button (to be extracted)
    fuel/
      providers/              # planned: #26 — fuel stats state
      repositories/           # planned: local-first data source (#56, prerequisite for #55)
      services/
        sync_service.dart     # planned: SyncService (see 03-sync.md)
  shared/
    api/                      # planned: API client, token handling (#30)
    storage/                  # planned: secure storage wrapper (#30)
  main.dart
  app.dart
```

Rules:

- Feature folders own their screens, widgets, providers and repositories.
- `shared/` is opt-in: a module moves there only when a second feature
  needs it.
- Tests live in `frontend/test/` (Flutter convention); mirroring of the
  `lib/` structure inside `test/` is welcome but not enforced.

**Status:** the structure above is the target. Today only `main.dart`,
`app.dart` and `features/home/presentation/home_screen.dart` exist.

## Build order (map of issues)

1. **#26 — HomeScreen fuel card consumes real API.** Replaces the hardcoded
   `3` counter in the Fuel card with data from the backend. First feature
   that needs `shared/api/` and a fuel provider. (Service / Repair counters
   stay hardcoded until their features exist.)
2. **#29/#30 — auth flow.** Login screen, `authProvider`, JWT stored in
   secure storage; API client attaches the token; 401 responses redirect to
   login (see the error contract in [02-backend.md](02-backend.md)).
3. **Local-first flow (client storage milestone, #56).**
   Drift database, repositories, `fuel/` feature: UI reads from Drift,
   writes go local first ([03-sync.md](03-sync.md)). This is the
   prerequisite for SyncService (#55).

## State management conventions (planned)

- Riverpod providers per feature; providers live inside the feature folder.
- UI never talks to Drift or the API directly — always through repositories.
- Async state (loading / data / error) as the single pattern for all
  providers; error states reuse the backend error codes
  (`AUTH_INVALID_CREDENTIALS`, …) from [02-backend.md](02-backend.md).

## Theming

- Material 3 with `colorSchemeSeed: Colors.blue` (already in `app.dart`).
- Stat cards currently tint their background with
  `baseColor.withValues(alpha: 0.08)` — when theming matures, move such
  values into a shared theme instead of inline styles.

## Testing

- Widget tests for every screen (`test/home_screen_test.dart` exists).
- When Riverpod lands: test providers with mocked repositories before
  testing widgets against them.
- Run via FVM: `fvm flutter test` — the same command CI uses
  (see [CONTRIBUTING.md](../../CONTRIBUTING.md)).
