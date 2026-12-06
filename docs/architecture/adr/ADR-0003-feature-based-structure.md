# ADR-0003: Use a feature-based code structure instead of layer-based

## Status

accepted (2026-12-06); implementation tracked in #31

## Context

A layer-based structure (e.g., `controllers/`, `services/`, `models/`)
makes it hard to reason about a single feature and increases the risk of
tight coupling. We want each feature to be self-contained and easy to
test.

## Decision

We will organize backend code by feature: `src/features/<feature>/`
contains all code for that feature (routes, controller, service, model,
tests). `shared/` holds only code used by two or more features.

## Considered alternatives

1. **Layer-based structure.** Pros: familiar to many developers. Cons:
   - A single feature's code is scattered across multiple directories.
   - Encourages tight coupling between layers.
2. **Feature-based structure.** Pros:
   - All code for a feature lives together, improving readability and
     maintainability.
   - Tests are colocated, making it easier to write and run them.
   - Shared code is explicit and limited to what's truly cross-cutting.

## Consequences

- **Positive:**
  - Clear boundaries between features.
  - Easier to add, remove, or refactor a feature without affecting
    others.
  - Shared code (error registry, DB connection) is centralized and
    well-defined.
- **Negative:**
  - Some developers may find it less familiar at first.
  - Care is needed to avoid duplicating code that should be shared.

## Rationale

A feature-based structure aligns with our goal of building and releasing
features independently. It also supports our testing strategy (colocated
tests) and makes the error-handling registry a clear, shared concern.

## References

- [02-backend.md](../02-backend.md) — code layout, `shared/errors/`,
  testing strategy.
- [00-overview.md](../00-overview.md) — project-wide conventions
  (feature-based layout applies to the frontend as well).
- Issue #31 — backend restructure acceptance criteria.
