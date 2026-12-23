<!--
Name this PR so it mirrors the feature issue:
feat: <feature name> — or fix:, docs:, etc. if the scope differs.
-->

## Feature

**Feature name:** <name from the issue title>

**Closes #N**

## Problem → Solution

<What problem the issue stated and how this PR solves it. Copy the
"Problem statement" from the issue, then describe what was implemented.>

## Changes

- <File/area>: <what changed and why>

## Contract / behavior changes

- [ ] No public API contract changes
- [ ] API contract updated in this PR (`docs/api/<feature>.md`)
- [ ] Deviations from the issue documented below
      <list deviations, if any — see the #24 precedent>

## Acceptance criteria (from the issue)

- [ ] <paste the issue's acceptance criteria as checkboxes and check them>

## Impacted areas (from the issue)

- [ ] Frontend (Flutter)
- [ ] Backend (Node.js)
- [ ] Database schema
- [ ] Tests
- [ ] Documentation

## How to test

```bash
docker compose run --rm backend npm run check-format
docker compose run --rm backend npm run lint
docker compose run --rm backend npm run test
```

<Expected results: test count, new tests, lint status.>

## Additional notes

<Anything the reviewer should know that is not in the issue.>
