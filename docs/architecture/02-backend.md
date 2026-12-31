# 02 — Backend

> **Status:** living document. Update when the backend architecture changes.
> Related docs: [00-overview.md](00-overview.md), [03-sync.md](03-sync.md)
> Decisions: [ADR-0001](adr/ADR-0001-custom-sync.md),
> [ADR-0002](adr/ADR-0002-per-component-releases.md),
> [ADR-0003](adr/ADR-0003-feature-based-structure.md)

## Stack

| Concern        | Choice                                |
| -------------- | ------------------------------------- |
| Runtime        | Node.js (LTS)                         |
| HTTP framework | Express                               |
| ORM            | Sequelize                             |
| Database       | PostgreSQL                            |
| Auth           | JWT (access token)                    |
| Tests          | Jest + Supertest (unit + integration) |

## Code structure (feature-based)

The backend follows the feature-based layout (ADR-0003): all code for one
feature lives in one folder, together with its tests. `shared/` holds only
code used by two or more features.

**Layout:**

```text
backend/
  src/
    features/
      auth/
        auth.routes.js
        auth.controller.js
        auth.service.js
        User.js
        tests/
          auth.integration.test.js
          auth.middleware.integration.test.js
          fixtures/
            auth-fixtures.js
    shared/
      db/                      # Sequelize connection
      middleware/              # JWT auth middleware
      utils/                   # logger
      errors/                  # error code registry
        errors.js              # { code: { status, message } }
    routes/                    # app-level route wiring only
    app.js                     # express app assembly
    server.js                  # entry point
  migrations/                  # DB schema migrations (cross-feature)
  tests/
    setup.js                   # global Jest setup (the only file here)
```

Rules (see ADR-0003 for rationale):

- One feature = one folder: model, routes, controller, service, validation.
- Tests are colocated: `features/<feature>/tests/` with a `fixtures/`
  subfolder. No top-level `tests/` with spec files. The global Jest
  `setup.js` is the one allowed exception: it stays at
  `backend/tests/setup.js` and is wired via `setupFilesAfterEnv` in
  `jest.config.js` — so the top-level `tests/` folder may contain test
  infrastructure only, never spec files.
- Unit vs. integration is distinguished by file naming:
  `*.unit.test.js` / `*.integration.test.js` (this convention is consumed
  by #27, which runs integration tests against PostgreSQL in CI).
- Feature routes live inside their feature folders. The top-level
  `routes/` holds app-level route wiring only — currently the
  protected-routes demo; it is removed once real protected features exist.
- `shared/` is opt-in: a module moves there only when a second feature
  actually needs it.
- Migrations live on the backend top level.

**Status:** implemented in #31. Fuel records (#24) landed in this
structure.

## Request flow

```mermaid
flowchart LR
    Client["Flutter app"] -->|"HTTPS + Bearer JWT"| MW["JWT middleware"]
    MW --> Routes["Feature routes"] --> C["Controller"] --> V["Validation"]
    V --> S["Service"] --> M["Sequelize model"] --> PG[("PostgreSQL")]
    S -->|"throws err.code"| EH["Global error handler"] -->|"JSON"| Client
```

Layers and responsibilities:

- **Routes** — wire paths to controllers; thin, no logic.
- **Controller** — parse/validate request, call service, shape the response.
- **Service** — business logic; may throw errors with `.code`.
- **Model** — Sequelize definition, table mapping.
- **shared/middleware** — JWT verification, central error handling.
- **shared/errors** — single source of truth for error codes, statuses,
  messages.

## Response contract

Successful responses wrap the payload in `data`:

```json
{
  "data": {
    "user": { "id": 1, "email": "user@example.com" },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

Errors use the flat shape below. So a client checks for the presence of
`error` vs `data`.

## Error handling contract

Errors are returned as flat JSON:

```json
{ "error": "AUTH_INVALID_CREDENTIALS", "message": "Invalid email or password" }
```

- `error` — a stable machine-readable code with namespaced naming, e.g.
  `AUTH_*`, `CONFLICT_*`.
- `message` — a human-readable description.
- Validation failures: HTTP 400. Auth failures: 401. Conflicts: 409.
  Not found: 404.
- Errors with no recognized code fall back to
  `{ "error": "INTERNAL_SERVER_ERROR", "message": "..." }` with HTTP 500;
  the fallback is itself a registered code in the registry (#35). Internal
  details are logged, not returned to the client.
- The 401 handling on the client is "redirect to login".

### Error codes (as implemented & planned)

| Code                                    | HTTP | Meaning                                              | Status            |
| --------------------------------------- | ---- | ---------------------------------------------------- | ----------------- |
| `CONFLICT_EMAIL_EXISTS`                 | 409  | registration/login with an email that already exists | implemented       |
| `AUTH_INVALID_CREDENTIALS`              | 401  | wrong email or password                              | implemented       |
| `AUTH_MISSING_TOKEN`                    | 401  | protected route called without an access token       | implemented       |
| `AUTH_INVALID_TOKEN`                    | 401  | token is invalid or expired                          | implemented       |
| `VALIDATION_BODY_MALFORMED`             | 400  | request body is not valid JSON                       | implemented       |
| `VALIDATION_EMAIL_PASSWORD_REQUIRED`    | 400  | register: email or password is missing               | implemented (#36) |
| `VALIDATION_LOGIN_CREDENTIALS_REQUIRED` | 400  | login: credentials are missing                       | implemented (#36) |
| `INTERNAL_SERVER_ERROR`                 | 500  | fallback for unknown and code-less errors            | implemented (#35) |

Feature-specific validation codes (fuel records: `VALIDATION_VOLUME_*`,
`VALIDATION_ODOMETER_*`, `VALIDATION_PRICE_*`, `VALIDATION_DATE_INVALID`,
`VALIDATION_FULLTANK_INVALID`, `VALIDATION_BODY_EMPTY`,
`VALIDATION_CARID_INVALID`, `FUEL_RECORD_NOT_FOUND`) are listed in the
[API contract](../api/fuel-records.md). Auth validation codes are listed in the table above.

All codes live in `src/shared/errors/errors.js`. The global error handler
uses this registry; no feature-specific switch logic remains in `app.js`.

## Database conventions

For sync-ready tables (new tables, starting with #24):

- UUID primary key (server-generated for server-created rows,
  client-generated for offline-created rows — see 03-sync.md).
- `user_id`, `car_id` foreign keys.
- `created_at` / `updated_at` in UTC.
- `deleted_at` nullable timestamp — soft delete.
- Schema changes only via migrations; never `sync: true` in production code
  (the test suite applies the same migrations to the isolated test DB —
  see `backend/tests/setup.js`).

**Exception:** the existing `users` table predates these conventions and
uses an integer primary key. It stays as is until a migration is
deliberately planned; new tables follow the conventions above.

## API surface

| Area         | Endpoints                                                | Status                                                            |
| ------------ | -------------------------------------------------------- | ----------------------------------------------------------------- |
| Auth         | `POST /api/auth/register` (creates user)                 | implemented                                                       |
| Auth         | `POST /api/auth/login` (issues JWT)                      | implemented                                                       |
| Protected    | `GET /api/protected/profile`, `POST /api/protected/data` | implemented — _example routes, will be replaced by real features_ |
| Fuel records | CRUD under `/api/fuel-records`                           | implemented (#24, #43)                                            |
| Fuel stats   | `GET /api/fuel-stats/consumption` (L/100km)              | planned (#25)                                                     |
| Sync         | delta endpoints for SyncService                          | planned (03-sync.md)                                              |

The protected routes are documentation examples exercising the JWT
middleware — treat them as placeholders, not as a stable contract. Endpoint
contracts live in `docs/api/` (one file per feature, added with the feature
itself — see #24).

## Testing strategy

- **Unit** (`*.unit.test.js`): services and pure logic; DB mocked.
- **Integration** (`*.integration.test.js`): routes + Sequelize against a
  real PostgreSQL test database.
- Tests run against the isolated `carplanner_test_db` (created by
  `docker/postgres/init-test-db.sql`); before each run the global setup
  (`backend/tests/setup.js`) applies all pending migrations. Migrations
  are the single source of schema truth.
- Run inside the container: `docker compose run --rm backend npm run test`.
- #27 reproduces this setup in the CI pipeline (Postgres service +
  test database), not a switch from mocks to a real DB — the real DB is
  already in use locally.
- Auth specs live in `src/features/auth/tests/` as
  `auth.integration.test.js` and `auth.middleware.integration.test.js`
  (moved and renamed in #31). The global `setup.js` stays at
  `backend/tests/setup.js` and is wired via `setupFilesAfterEnv`.
- The error-code registry is covered by the first unit suite:
  `src/shared/errors/tests/errors.unit.test.js` (colocated `tests/`,
  `#*.unit.test.js` naming — #35).
