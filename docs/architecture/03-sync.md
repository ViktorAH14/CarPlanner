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
already-working local flow. This document records the design so that the
future client work aligns with the schema conventions already landed
by #24.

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
  "since": { "fuel_records": "2026-12-06T10:00:00Z" },
  "changes": [
    {
      "table": "fuel_records",
      "id": "uuid-1",
      "op": "upsert",
      "base_updated_at": "2026-12-01T08:30:00Z",
      "data": { "volume": 40.2, "odometer": 85310 }
    },
    { "table": "fuel_records", "id": "uuid-2", "op": "delete" }
  ]
}
```

- `since` — the client's `last_synced_at` per table at the moment the batch
  was assembled (a map keyed by table, matching the per-table cursors of
  the pull flow). The server uses it solely to compute the pull delta
  returned in the same response; it never gates mutation acceptance.
  Cursors are always server-stamped values taken from previous responses,
  so client/server clock skew never distorts the pull window. `since: null`
  for a table (first sync, or a device that has never pulled) → the pull
  section for that table is a full snapshot, not a delta.
- Each `upsert` entry carries `base_updated_at` — the row version the
  client based its edit on. The server compares it with the stored
  `updated_at`: newer or unknown row → apply and stamp a fresh
  authoritative `updated_at`; equal or older → no-op. This single check
  provides both last-writer-wins and retry idempotency. `base_updated_at`
  is a wire-protocol field only: it is derived from the client's stored
  copy of `updatedAt` and is never persisted as a column.
- Offline-created rows (a row that exists only on the client) send no
  `base_updated_at`: the server accepts the row as new, adopts the
  client-generated UUID (valid and not already present) and stamps a fresh
  authoritative `updated_at`.
- `delete` maps to soft delete on the server (`deleted_at` set) and applies
  unconditionally: repeated tombstones are no-ops. This is deliberately
  more tolerant than the CRUD `DELETE /api/fuel-records/:id`, which returns
  404 on a repeat delete — the sync path optimizes for convergence, not for
  call-site errors.
- The response carries per-entry acks plus the pull delta, wrapped in
  `data` per the standard response contract:

```json
{
  "data": {
    "ack": {
      "applied": ["uuid-1"],
      "superseded": []
    },
    "pull": {
      "cursors": { "fuel_records": "2026-12-06T12:00:00Z" },
      "changes": [
        {
          "table": "fuel_records",
          "id": "uuid-3",
          "op": "upsert",
          "data": { "volume": 38.5, "odometer": 85100 }
        }
      ]
    }
  }
}
```

- `ack.applied` — mutations accepted and stamped with a fresh
  `updated_at`. `ack.superseded` — mutations that lost last-writer-wins
  (a newer server version existed). Both lists clear entries from the
  local mutation log; superseded ones are cleared only after the `pull`
  delta from the same response is applied, so the losing edit is replaced
  by the winning version within the same cycle.
- `pull.cursors` are server-stamped values the client stores as its
  `last_synced_at` per table — the `since` of the next cycle.

### Pull (server → client)

The client tracks `last_synced_at` per table. Pull delta = all rows where
`updated_at > last_synced_at`, including tombstones (soft-deleted rows) so
the client can remove them locally.

- Rows are applied by the conflict rule below.
- Tombstones win regardless of timestamps (see conflict resolution).
- Implementation note: the delta query reads soft-deleted rows explicitly,
  bypassing the default Sequelize scope that hides `deleted_at` from CRUD
  reads — tombstones must reach the client even though `deletedAt` never
  appears in CRUD responses.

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
- Push is idempotent by the LWW check: a retried `upsert` whose
  `base_updated_at` is equal to or older than the stored `updated_at` is a
  no-op (reported as `superseded`), so a retry never duplicates or
  regresses data.

## Scope guard

Sync is deliberately **not implemented** in the current milestone. This
document records the design so that the future client work aligns with the
schema conventions already landed by #24. Implementation order after the
current milestone: delta endpoints → SyncService → background scheduling →
conflict tests.

No production code depends on this document being final — treat it as the
current best plan (ADR-0001 rationale covers why not PowerSync).
Implementation is tracked as #55.
