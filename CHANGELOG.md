# Changelog

All notable changes to this project are documented in this file.

This file is a hand-written summary of project releases: version, date, and
the key changes at the project level. Detailed per-package changelogs
(`backend/CHANGELOG.md`, `frontend/CHANGELOG.md`) are generated automatically
by [release-please](https://github.com/googleapis/release-please) from
Conventional Commits — do not edit them manually.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
While the version is `0.x`, the API is considered unstable; see
[CONTRIBUTING.md](./CONTRIBUTING.md), "Versioning & Releases".

## [2026-12-26] — Backend v0.5.1

### Highlights

- **Security hardening:** API responses no longer leak internal error messages. An error with an unrecognized code (or no code at all) now resolves to the registered generic `INTERNAL_SERVER_ERROR` fallback instead of exposing the raw `err.message` to the client (#35).

### Backend (backend-v0.5.1)

- **Error fallback:** `resolveError` falls back to `INTERNAL_SERVER_ERROR` (500) for unknown codes and code-less errors; the original message remains visible only in the server log, matching the error-handling contract in `docs/architecture/02-backend.md` (#35).
- **Registry completeness:** `INTERNAL_SERVER_ERROR` added to the error-code registry as the single fallback definition, replacing a hardcoded string.
- **Docs hygiene:** the registry JSDoc now references the error-handling contract in 02-backend.md instead of ADR-0003 (which covers the feature-based structure, not registry rules).
- **Tests:** first unit test suite for the error registry — known-code passthrough, unknown-code and no-code fallbacks (message not leaked), `createError` rejection on unregistered codes. 39 tests passing.

### Frontend

- No release this cycle; frontend stays at frontend-v0.2.1.

### Comparison Links

- Backend: [Compare backend-v0.5.0...backend-v0.5.1](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.5.0...backend-v0.5.1)
- Frontend: unchanged since [frontend-v0.2.1](https://github.com/ViktorAH14/CarPlanner/releases/tag/frontend-v0.2.1)

## [2026-12-23] — Backend v0.5.0

### Highlights

- **Per-car fuel history:** the fuel-records list now accepts an optional `?carId=` filter (#43) — the first step toward per-car consumption analysis once the cars feature lands.

### Backend (backend-v0.5.0)

- **carId list filter:** `GET /api/fuel-records` accepts an optional `?carId=<uuid>`; it combines with `limit`/`offset` and the existing date-descending sort, is scoped to the requesting user, and an invalid UUID returns 400 `VALIDATION_CARID_INVALID`. An empty `?carId=` is treated as omitted; a valid unknown UUID returns an empty list (#43).
- **Docs alignment:** API contract, READMEs, CONTRIBUTING and the architecture docs updated together with the feature; test setup docs corrected to the migration-based flow.
- **Tooling fix:** the repo README is now mounted into the backend container so `npm run generate:docs` works locally (`docker-compose.yml`, root-level change).

### Frontend

- No release this cycle; frontend stays at frontend-v0.2.1.

### Comparison Links

- Backend: [Compare backend-v0.4.0...backend-v0.5.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.4.0...backend-v0.5.0)
- Frontend: unchanged since [frontend-v0.2.1](https://github.com/ViktorAH14/CarPlanner/releases/tag/frontend-v0.2.1)

## [2026-12-15] — Backend v0.4.0

### Highlights

- **First business feature landed:** fuel records. The app can now store refueling events — the foundation for fuel consumption stats, service reminders, and the offline-first sync layer (#23).

### Backend (backend-v0.4.0)

- **Fuel records model:** new `FuelRecord` model with a sync-ready schema — UUID primary key, `updated_at`, `deleted_at` for soft delete (#24).
- **Migrations infrastructure:** DB schema is now managed by migrations (`sequelize-cli`), replacing ad-hoc sync on startup (#24).
- **Fuel records API:** full CRUD under `/api/fuel-records` behind JWT auth — create, list with pagination, single record, partial update (PATCH primary, PUT as an alias with identical semantics), soft delete (#24).
- **Validation:** required `odometer`/`price`, positive volume, ISO date, boolean `fullTank`; error codes registered centrally in the error-code registry (#24).
- **API contract:** `docs/api/fuel-records.md` describes the implemented API; deviations from the original issue (PATCH alias, `price` semantics, server-side UUIDs) documented in the issue.
- **Fixes:** JSDoc type syntax in the error registry (docs generation), 400 on malformed JSON bodies, DB pool cleanup in auth tests.

### Frontend

- No release this cycle; frontend stays at frontend-v0.2.1.

### Comparison Links

- Backend: [Compare backend-v0.3.0...backend-v0.4.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.3.0...backend-v0.4.0)
- Frontend: unchanged since [frontend-v0.2.1](https://github.com/ViktorAH14/CarPlanner/releases/tag/frontend-v0.2.1)

## [2026-12-01] — Backend v0.3.0 / Frontend v0.2.1

### Backend (backend-v0.3.0)

- **Linting:** added a lint script covering `eslint.config.cjs`.

### Frontend (frontend-v0.2.1)

- **Fix:** resolved analyzer warnings found by CI (deprecated `withOpacity`, dangling library doc comment, invalid `await` in widget test).

### Infrastructure & Docs

- **CI:** added separate frontend CI pipeline (`flutter analyze`, tests, `dart doc` with artifact upload) and path filtering for both pipelines; pinned Flutter version via FVM. Internal changes, no version bump.

### Comparison Links

- Backend: [Compare backend-v0.2.0...backend-v0.3.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.2.0...backend-v0.3.0)
- Frontend: [Compare frontend-v0.2.0...frontend-v0.2.1](https://github.com/ViktorAH14/CarPlanner/compare/frontend-v0.2.0...frontend-v0.2.1)

## [0.2.0] - 2026-11-17

### Highlights

- **Release automation refined:** `release-please` now scopes releases by package path (`backend/` and `frontend/`). Root-level commits (docs, configs, workflows) no longer trigger component releases, reducing noise in changelogs and unnecessary version bumps.
- **Path-based scoping implemented:** added `"path"` fields in `release-please-config.json` so that only relevant package directories affect their own versions and changelogs.
- **Root CHANGELOG updated:** clarified roles of root vs. per-package changelogs; added comparison links for quick diff review.

### Backend (backend-v0.2.0)

- **Auth module:** added JWT middleware and protected routes.
- **Token flow:** implemented JWT token generation and integrated with existing auth flow.
- **Minimal config:** added basic configuration and user registration setup.
- **Tests:** stabilized DB sync races and simplified Docker environment.

### Frontend (frontend-v0.2.0)

- **Home screen:** implemented `HomeScreen` with stats cards and action button.
- **UI components:** added simple layout with responsive stats cards.
- **Testing:** added widget tests for the new home screen.

### Infrastructure & Docs

- **Config update:** added path scoping to `release-please-config.json`.
- **Documentation:** updated `CONTRIBUTING.md` with release scope rules; clarified root changelog purpose.

### Comparison Links

- Backend: [Compare backend-v0.1.0...backend-v0.2.0](https://github.com/ViktorAH14/CarPlanner/compare/backend-v0.1.0...backend-v0.2.0)
- Frontend: [Compare frontend-v0.1.0...frontend-v0.2.0](https://github.com/ViktorAH14/CarPlanner/compare/frontend-v0.1.0...frontend-v0.2.0)

---

## [0.1.0] - 2026-11-17

First working state of the project. Versioning starts at `0.1.0` because the
public API is still evolving; a `1.0.0` release will follow once the API
surface stabilizes.

### Added

- Authentication module: registration and login endpoints returning signed JWT tokens; protected routes require `Authorization: Bearer <token>`.
- Flutter frontend with a feature-based architecture: Home Screen with statistic cards, Material 3 design, widget tests for `HomeScreen`.
- Containerized backend (Node.js + Express + Sequelize) and PostgreSQL via Docker Compose, with an isolated test database (`carplanner_test_db`) initialized by a script in `docker/postgres/`.
- Issue templates for bugs, features, tasks, tests, security, documentation, and performance reports.
- PR templates: default plus seven typed variants mirroring the issue templates (#12).
- `CONTRIBUTING.md`: developer setup, branch naming convention (`type/<issue#>-<short-name>`), Conventional Commits style, PR workflow, versioning and release policy (#12, #14).
- Russian documentation (`README_RU.md`) mirroring the English version (#12).
- Release automation with release-please: per-component versions (`backend-vX.Y.Z`, `frontend-vX.Y.Z`), automated per-package changelogs, and a hand-written root summary (#14).

### Fixed

- Typos in `README.md` (`presentation/`, `pubspec.lock`, `generates`, `browser`) (#12).
