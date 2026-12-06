# ADR-0002: Release backend and frontend as separate components

## Status

accepted (2026-12-06)

## Context

The mobile app and the backend are developed and released at different
speeds. The backend may get new endpoints while the app stays on an older
version, and vice versa.

## Decision

We will use per-component versioning and release automation
(release-please) so that the backend and the frontend have independent
versions (`backend-vX.Y.Z`, `frontend-vX.Y.Z`).

## Considered alternatives

1. **Single monorepo version.** Pros: simple mental model. Cons: forces
   both components to bump together, even if only one changed.
2. **Manual versioning.** Pros: flexible. Cons: error-prone, easy to
   desync versions and changelogs.
3. **Per-component automated releases.** Pros:
   - Each component's version reflects its own changes.
   - Breaking changes in one component don't force a bump in the other.
   - Release automation (release-please) keeps versions and changelogs
     consistent.

## Consequences

- **Positive:**
  - Releases are decoupled; each component evolves at its own pace.
  - Breaking changes are signaled clearly via Conventional Commits and
    affect only the relevant component.
  - The root `CHANGELOG.md` provides a human-readable summary of each
    release.
- **Negative:**
  - Slightly more complex release workflow (two release PRs instead of
    one).
  - Consumers must track two version numbers.

## Rationale

Independent releases give us flexibility and clarity. The automation
removes the risk of manual mistakes, and the root changelog keeps the
overall picture understandable.

## References

- [CONTRIBUTING.md](../../../CONTRIBUTING.md) — release automation,
  versioning rules.
- Root `CHANGELOG.md` — hand-written summary of releases.
