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

**Current layout** (layer-based, per README):

```text
backend/src/
  config/          # database configuration
  controllers/     # HTTP request handlers
  middleware/      # JWT authentication middleware
  models/          # Sequelize models
  routes/          # API route definitions
  services/        # business logic
  utils/           # shared utilities (logger)
backend/tests/     # auth.test.js, auth.middleware.test.js, setup.js
```

**Target layout:**

```text
backend/
  src/
    features/
      auth/
        auth.routes.js
        auth.controller.js
        auth.service.js
        tests/
          auth.unit.test.js
          auth.integration.test.js
          fixtures/
    shared/
      db/                      # Sequelize connection + config
      middleware/              # JWT auth middleware, error handler
      config/
      utils/
      errors/                  # ← NEW: error code registry
        errors.js              # { code: { status, message } }
    app.js                     # express app assembly
    server.js                  # entry point
  migrations/                  # DB schema migrations (cross-feature)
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
- `shared/` is opt-in: a module moves there only when a second feature
  actually needs it.
- Migrations live on the backend top level.

**Status:** the restructure is tracked in #31 (including the move of the
error-code registry into `shared/errors/`). Fuel records (#24) will land
directly in the new structure.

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
  internals are logged, not returned to the client.
- The 401 handling on the client is "redirect to login".

### Error codes (as implemented & planned)

| Code                          | HTTP | Meaning                                              | Status        |
| ----------------------------- | ---- | ---------------------------------------------------- | ------------- |
| `CONFLICT_EMAIL_EXISTS`       | 409  | registration/login with an email that already exists | implemented   |
| `AUTH_INVALID_CREDENTIALS`    | 401  | wrong email or password                              | implemented   |
| `AUTH_MISSING_TOKEN`          | 401  | protected route called without an access token       | implemented   |
| `AUTH_INVALID_TOKEN`          | 401  | token is invalid or expired                          | implemented   |
| _(validation code, name TBD)_ | 400  | request is missing required fields                   | planned (#24) |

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
  (the test suite uses `sync({ force: true })` against the isolated test DB
  — that is test infrastructure, not production).

**Exception:** the existing `users` table predates these conventions and
uses an integer primary key. It stays as is until a migration is
deliberately planned; new tables follow the conventions above.

## API surface

| Area         | Endpoints                                                | Status                                                            |
| ------------ | -------------------------------------------------------- | ----------------------------------------------------------------- |
| Auth         | `POST /api/auth/register` (creates user)                 | implemented                                                       |
| Auth         | `POST /api/auth/login` (issues JWT)                      | implemented                                                       |
| Protected    | `GET /api/protected/profile`, `POST /api/protected/data` | implemented — _example routes, will be replaced by real features_ |
| Fuel records | CRUD under `/api/fuel-records`                           | planned (#24)                                                     |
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
  `docker/postgres/init-test-db.sql`); before each run all tables are
  dropped and recreated (`sequelize.sync({ force: true })`).
- Run inside the container: `docker compose run --rm backend npm run test`.
- #27 reproduces this setup in the CI pipeline (Postgres service +
  test database), not a switch from mocks to a real DB — the real DB is
  already in use locally.
- Current spec files (`auth.test.js`, `auth.middleware.test.js`) are
  reorganized per feature in #31 and renamed to the unit/integration
  convention; until then the top-level `tests/` folder is their actual
  location. The global `setup.js` is permanent at `backend/tests/setup.js`
  and does not move as part of #31.
