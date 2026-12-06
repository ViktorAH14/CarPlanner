# ADR-0001: Use a custom sync layer instead of PowerSync

## Status

accepted (2026-12-06)

## Context

We need offline-first and sync for a single-user app with simple CRUD (fuel
records, stats). The client must work without network; changes are pushed
when connectivity returns. See [03-sync.md](../03-sync.md) for the sync
model.

## Decision

We will implement a custom `SyncService` with push/pull deltas and
last-writer-wins conflict resolution, instead of adopting PowerSync.

## Considered alternatives

1. **PowerSync / similar off-the-shelf sync.** Pros: battle-tested,
   ready-to-use. Cons:
   - Overkill for our scale (single-user, few tables, no complex
     collaboration).
   - Adds a large runtime dependency and learning curve.
   - Less control over conflict rules (we want delete-wins and explicit
     tombstones).
2. **No sync, online-only.** Pros: simplest. Cons: breaks the core
   requirement of offline-first.
3. **Custom sync layer.** Pros:
   - Tailored to our needs: simple delta format, explicit tombstone
     handling, delete-wins rule.
   - Minimal runtime footprint.
   - Easy to test and reason about (one file per feature, no hidden magic).

## Consequences

- **Positive:**
  - We own the sync logic and can adapt it quickly as requirements evolve.
  - The sync design is documented upfront ([03-sync.md](../03-sync.md)) and
    aligned with schema conventions (UUID, `updated_at`, `deleted_at`).
  - The implementation is deferred until the local flow is ready
    (Drift + repositories), which matches our build order.
- **Negative:**
  - We must implement and maintain the sync layer ourselves.
  - Idempotency and ordering require care; addressed by making pushes
    idempotent and applying pull deltas in order.

## Rationale

For a single-user, offline-first app with a small set of entities, a custom
sync layer is simpler and more transparent than a full-featured sync
engine. It also lets us define the exact conflict behavior we want
(delete-wins) without fighting a generic solution.

## References

- [03-sync.md](../03-sync.md) — sync model, delta format, conflict
  resolution.
- [CONTRIBUTING.md](../../../CONTRIBUTING.md) — how to implement and test
  sync.
