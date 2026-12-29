# Fuel records — API contract

> **Status:** implemented (issue #24). This document describes the API
> as implemented; changes to behavior must be reflected here in the same
> commit.
> Related docs: [02-backend.md](../architecture/02-backend.md) — response/error
> contract, [03-sync.md](../architecture/03-sync.md) — sync-ready schema.

## Data model

A fuel record represents one refueling event.

| Field       | Type                | Constraints                                  | Notes                                          |
| ----------- | ------------------- | -------------------------------------------- | ---------------------------------------------- |
| `id`        | UUID v4             | primary key, server-generated                | serialized as a string in JSON                 |
| `userId`    | integer             | FK -> `users.id`, not settable by the client | taken from the JWT, never from the body        |
| `carId`     | UUID, nullable      | no FK constraint yet (no `cars` table)       | see Decisions, D4                              |
| `date`      | date (UTC)          | required, default: now                       | date of the refueling, not of the call         |
| `volume`    | decimal(8,2)        | required, > 0                                | liters                                         |
| `odometer`  | integer             | required, >= 0                               | km at the moment of refueling                  |
| `price`     | decimal(10,2)       | required, >= 0                               | total price for the volume (not per liter)     |
| `fullTank`  | boolean             | required, default: false                     | true marks a fill-to-full event; needed by #25 |
| `createdAt` | timestamp (UTC)     | server-generated                             |                                                |
| `updatedAt` | timestamp (UTC)     | server-generated                             | used by the future sync                        |
| `deletedAt` | timestamp, nullable | set by DELETE only                           | soft delete; never returned to clients         |

Indexes: `(user_id, date)` for list queries, `(user_id, updated_at)`
for future sync pagination.

## Endpoints

All routes are protected: the JWT middleware runs on the router level,
`userId` comes from the token. Records are always scoped to the
requesting user.

### POST /api/fuel-records

Creates a record. `userId`, `id` and `carId` are ignored in the body.

Request:

```json
{
  "date": "2026-12-08",
  "volume": 42.5,
  "odometer": 87400,
  "price": 2455.0,
  "fullTank": true
}
```

201 Created:

```json
{
  "data": {
    "fuelRecord": {
      "id": "b3c1a7e2-9f4d-4c2a-8b1e-6d5f0a9c2e31",
      "userId": 1,
      "carId": null,
      "date": "2026-12-08",
      "volume": 42.5,
      "odometer": 87400,
      "price": 2455.0,
      "fullTank": true,
      "createdAt": "2026-12-08T18:33:00.000Z",
      "updatedAt": "2026-12-08T18:33:00.000Z"
    }
  }
}
```

A request body that is not valid JSON returns 400
`VALIDATION_BODY_MALFORMED` (handled globally, see 02-backend.md).

### GET /api/fuel-records

List of the user's records, soft-deleted ones excluded. Sorted by
`date` DESC, `createdAt` DESC.

Query parameters:

| Param    | Type           | Default | Notes                                          |
| -------- | -------------- | ------- | ---------------------------------------------- |
| `limit`  | integer 1..100 | 50      | out-of-range values fall back to the default   |
| `offset` | integer >= 0   | 0       | out-of-range values fall back to the default   |
| `carId`  | UUID           | —       | filters the list by car, see rules below (#43) |

Filtering rules:

- `carId` restricts the list to the user's records with that `car_id`;
  the `userId` scope is always applied on top, so a user cannot read
  another user's records through `carId`.
- Records with `car_id = NULL` are excluded when the filter is set.
- Omitted `carId` (or an empty `?carId=`) → all records of the user,
  behavior unchanged.
- A syntactically valid UUID matching no records → `200` with
  `data.items: []` and `total: 0` (the parameter is a filter, not a
  resource reference — no 404).
- A non-UUID value → `400` `VALIDATION_CARID_INVALID`.
- `total` reflects the filtered count, not the unfiltered one.

### GET /api/fuel-records/:id

200 OK with `data.fuelRecord`, or 404 with `FUEL_RECORD_NOT_FOUND`
(also returned for another user's record — no existence leak).

### PATCH (or PUT) /api/fuel-records/:id

Partial update: every field except `id`, `userId` and `carId` is
optional; at least one field must be present. `updatedAt` is bumped.
`PATCH` is the primary method (per issue #24); `PUT` is accepted as a
synonym with identical semantics and hits the same handler.
Missing record -> 404 `FUEL_RECORD_NOT_FOUND`. Validation errors are
the same codes as on create; an empty body (only non-updatable fields)
returns 400 `VALIDATION_BODY_EMPTY`.

200 OK with the updated `data.fuelRecord`.

### DELETE /api/fuel-records/:id

Soft delete: sets `deletedAt`, keeps the row (needed for sync).
The record stops appearing in all lists and lookups.

200 OK:

```json
{
  "data": {
    "deleted": true
  }
}
```

Idempotent note: deleting an already deleted (or missing) record
returns 404 `FUEL_RECORD_NOT_FOUND`.

## Error codes

Feature codes, registered in `src/shared/errors/errors.js`:

| Code                           | HTTP | Meaning                            |
| ------------------------------ | ---- | ---------------------------------- |
| `FUEL_RECORD_NOT_FOUND`        | 404  | no such record for this user       |
| `VALIDATION_VOLUME_REQUIRED`   | 400  | `volume` missing                   |
| `VALIDATION_VOLUME_POSITIVE`   | 400  | `volume` must be > 0               |
| `VALIDATION_ODOMETER_REQUIRED` | 400  | `odometer` missing                 |
| `VALIDATION_ODOMETER_INVALID`  | 400  | `odometer` must be an integer >= 0 |
| `VALIDATION_PRICE_REQUIRED`    | 400  | `price` missing                    |
| `VALIDATION_PRICE_NEGATIVE`    | 400  | `price` must be >= 0               |
| `VALIDATION_DATE_INVALID`      | 400  | `date` is not a valid ISO date     |
| `VALIDATION_FULLTANK_INVALID`  | 400  | `fullTank` must be a boolean       |
| `VALIDATION_BODY_EMPTY`        | 400  | update with no updatable fields    |
| `VALIDATION_CARID_INVALID`     | 400  | `carId` is not a valid UUID        |

App-level codes, also in the registry:

| Code                        | HTTP | Meaning                        |
| --------------------------- | ---- | ------------------------------ |
| `VALIDATION_BODY_MALFORMED` | 400  | request body is not valid JSON |

Validation naming pattern (also applies to future features):
`VALIDATION_<FIELD>_<REASON>`.

## Decisions

- **D1. UUID in JSON is a string.** No binary/hex serialization. IDs are
  generated server-side today; offline-created records with
  client-generated UUIDs will be accepted via the sync delta endpoint,
  not via POST (see [03-sync.md](../architecture/03-sync.md)) — tracked
  with the sync follow-up, not here.
- **D2. Soft delete is invisible on reads.** `deletedAt` is never in
  responses; deleted records are excluded from lists and lookups.
- **D3. Pagination is offset/limit.** Cursor pagination (by
  `updatedAt`) is a sync-layer concern, not a CRUD concern.
- **D4. `carId` is nullable, without a FK.** The `cars` feature does
  not exist yet; adding the FK is a follow-up. The `?carId=` list
  filter is implemented (issue #43) and works with plain UUID values;
  when the `cars` table lands, no contract change is expected.
- **D5. Decimals are serialized as JSON numbers**, not strings
  (Sequelize returns DECIMAL as strings — the service converts).
- **D6. `date` (refueling date) is a real field**, defaulting to
  "now"; it is not derived from `createdAt`.
- **D7. `fullTank` defaults to `false`.** Full-tank fills are the less
  common case, so the client should not have to uncheck the flag on
  every entry. #25 treats `fullTank: true` as chain boundaries when
  computing consumption; partial fills between two full-tank events
  only contribute their volume.
