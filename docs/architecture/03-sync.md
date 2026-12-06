# 03 — Offline-First & Sync Flow

> **Status:** living document. Update when the sync design evolves.
> Related docs: [00-overview.md](00-overview.md), [02-backend.md](02-backend.md)
> Decisions: [ADR-0001](adr/ADR-0001-custom-sync.md) — why a custom sync layer
> over PowerSync.

## The core idea

The local database (Drift/SQLite) is the **primary source of truth** for the
UI. The server is a sync target, not a dependency. Every user-facing flow
must work fully offline: create a refueling record on the road with no
signal, edit it later, view stats — always locally. The sync layer pushes
local changes to the server and pulls remote changes down, reconciling
both sides.

> **Note:** offline-first is the _target_ behavior. As of now, the client
> has no local storage at all; this document describes what we are building
> towards, not what exists.

## Invariants

Four rules the sync design must never break:

1. **Local-first writes.** Every data change is written to Drift first and
   confirmed to the UI before any network call is made.
2. **Network-free reads.** All UI reads come from Drift; the network is
   never on the read path.
3. **Dirty-flag queue.** Un-synced changes are tracked as dirty entries in
   a local mutation log — one entry per changed row
   (`{ table, row_id, operation, changed_at }`). Entries are cleared only
   after the server acknowledges the push.
4. **Server contract.** The server accepts push deltas, stamps the
   authoritative `updated_at`, and serves pull deltas including tombstones.
   The delta format is fixed in the Push/Pull sections below; endpoint
   contracts live in `docs/api/` (see 02-backend.md).

## Target data flow

```mermaid
flowchart LR
    UI["UI screens"] -->|"read"| Drift[("Drift / SQLite")]
    UI -->|"write"| Repo["Repositories"]
    Repo -->|"write locally"| Drift
    Repo -->|"enqueue mutation"| Sync["SyncService"]
    Sync -->|"push deltas"| API["API /api/sync"]
    Sync -->|"pull deltas"| Drift
    API --> Server[("PostgreSQL")]
```

## Status: implemented vs planned

| Piece                          | Status                                                 |
| ------------------------------ | ------------------------------------------------------ |
| Local Drift storage            | **not started** — only a static HomeScreen stub exists |
| UI reads/writes from local DB  | planned (depends on Drift)                             |
| Repositories pattern           | planned                                                |
| SyncService (push/pull deltas) | planned                                                |
| Server delta endpoints         | planned                                                |
| Conflict resolution            | designed (below), not implemented                      |
| Background sync scheduling     | planned                                                |

**Current reality:** the frontend is a static HomeScreen stub — no local
database, no repositories, no sync. Everything described below is the target
design. The actual build order is: local Drift storage and the
repositories/flow for fuel records first, then SyncService on top of an
already-working local flow. This document records the design in advance so
that #24 (schema conventions) and the future client work align with it.

## Sync model design

### Change tracking

Every sync-ready table carries the sync-ready schema conventions from
[02-backend.md](02-backend.md):

- UUID primary key (server-generated for new rows, client-generated for
  offline-created rows — the server adopts client UUIDs as long as they are
  valid UUIDs not already present).

> **Note:** the existing `users` table predates the sync conventions and
> uses an integer primary key. Sync-ready conventions apply to new tables,
> starting with `fuel_records` (#24).

- `created_at` / `updated_at` (UTC), `deleted_at` (soft delete).

The client maintains a local **mutation log** (the dirty-flag queue): every
local write appends `{ table, row_id, operation, changed_at }` to it. This
log is the push queue; an entry is removed once the server acknowledges the
delta.

### Push (client → server)

SyncService sends batches of pending mutations:

```json
{
  "since": "2026-12-06T10:00:00Z",
  "changes": [
    {
      "table": "fuel_records",
      "id": "uuid-1",
      "op": "upsert",
      "data": { "liters": 40.2, "odometer": 85310 }
    },
    { "table": "fuel_records", "id": "uuid-2", "op": "delete" }
  ]
}
```

- `delete` maps to soft delete on the server (`deleted_at` set).
- The server stamps `updated_at` on acceptance. A row the client has not
  seen before adopts the server's authoritative `updated_at`.
- Acknowledged mutations are removed from the local log; the response also
  carries a **pull delta** (see below) so a full cycle costs one round-trip.

### Pull (server → client)

The client tracks `last_synced_at` per table. Pull delta = all rows where
`updated_at > last_synced_at`, including tombstones (soft-deleted rows) so
the client can remove them locally.

- Rows are applied by the conflict rule below.
- Tombstones win regardless of timestamps (see conflict resolution).

### Conflict resolution

Given single-user scope, conflicts are rare: the same account editing the
same row on two devices. Chosen strategy: **last-writer-wins by
`updated_at`, with tombstones taking precedence.**

- Local row newer than server row → local version wins; server row updated.
- Server row newer → server version overwrites local.
- Deleted on one side, edited on the other → deletion wins (tombstone
  precedence). Rationale: resurrecting a row the user explicitly deleted is
  worse UX than losing one edit; single-user scope makes accidental
  concurrent edit-and-delete rare.

This trade-off is accepted consciously; revisit if multi-user shared cars
ever become a feature (out of scope).

### Ordering and idempotency

- Deltas carry monotonic sequence numbers (or strictly ordered
  `updated_at`) — the client applies pull deltas in order.
- Push must be idempotent: the server treats an already-known UUID with an
  equal or older `updated_at` as a no-op, so a retried push never
  duplicates or regresses data.

## Scope guard

Sync is deliberately **not implemented** in the current milestone. This
document records the design so that #24 (fuel record model) and the schema
conventions already anticipate it. Implementation order after the current
milestone: delta endpoints → SyncService → background scheduling →
conflict tests.

No production code depends on this document being final — treat it as the
current best plan (ADR-0001 rationale covers why not PowerSync).
