# ADR-XXXX: <Short title in imperative mood, e.g. "Use a custom sync layer">

> Copy this template into `adr/ADR-XXXX-<short-name>.md`. Number ADRs
> sequentially (0001, 0002, …); never reuse numbers. Once written, an ADR
> is **not edited** — if a decision changes, write a new ADR that
> supersedes the old one and mark the old one as `superseded`.

## Status

`proposed` | `accepted` | `superseded by [ADR-YYYY](ADR-YYYY-<short-name>.md)` | `deprecated`

Add the acceptance date when the decision is accepted:

> **Status:** accepted
> **Date:** YYYY-MM-DD

## Context

What problem are we solving, and what forces are at play?

- The situation as it is _now_, not the history of the project.
- Constraints: scale, deadline, team size, single-user scope, etc.
- Requirements that shape the decision (link to issues/docs where relevant).

Keep it factual: a reader with no project memory should understand why this
decision had to be made at all.

## Decision

The choice, stated in one or two sentences in active voice:

> We will …

This is the sentence people will quote. If you cannot state the decision in
one sentence, the problem is not understood well enough yet.

## Considered alternatives

Number every serious option, including the one chosen:

1. **Alternative A.** Pros: … Cons: …
2. **Alternative B.** Pros: … Cons: …

Be honest with cons — the point is to record why the trade-off was
accepted, not to justify the choice. "We considered nothing else" is
acceptable only for trivial decisions (which probably should not be an ADR
at all).

## Consequences

What becomes easier, what becomes harder, what risks appear:

- **Positive:** …
- **Negative:** …

Include the _accepted_ costs explicitly (e.g. "we must implement and
maintain X ourselves") — a hidden cost is a future incident.

## Rationale

One short paragraph: the core argument that tipped the scales. If the
rationale is longer than a paragraph, the Context section is missing
something.

## References

- Related docs (`docs/architecture/…`), issues, and prior ADRs.
- External material only if it actually informed the decision.
