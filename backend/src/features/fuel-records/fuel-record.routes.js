'use strict';

const express = require('express');
const {
  authenticateToken,
} = require('../../shared/middleware/auth.middleware');
const service = require('./fuel-record.service');

const router = express.Router();

/**
 * Wraps an async route handler so any thrown/rejected error propagates
 * to the global error handler in app.js, which resolves it through
 * src/shared/errors/errors.js (ADR-0003). No per-feature error
 * translation lives here.
 */
const wrap = fn => (req, res, next) =>
  Promise.resolve(fn(req, res)).catch(next);

// All routes are protected: userId comes from the JWT, never from the body.
router.use(authenticateToken);

// POST /api/fuel-records
router.post(
  '/',
  wrap(async (req, res) => {
    const record = await service.createRecord(req.user.id, req.body);
    res.status(201).json({ data: { fuelRecord: record } });
  })
);

// GET /api/fuel-records?limit=&offset=&carId=
router.get(
  '/',
  wrap(async (req, res) => {
    res.json({ data: await service.listRecords(req.user.id, req.query) });
  })
);

// GET /api/fuel-records/:id
router.get(
  '/:id',
  wrap(async (req, res) => {
    const record = await service.getRecord(req.user.id, req.params.id);
    res.json({ data: { fuelRecord: service.toClientJSON(record) } });
  })
);

// PATCH/PUT /api/fuel-records/:id — partial update (contract: every field
// except id, userId, carId is optional; at least one field must be present).
// The issue (#24) calls for PATCH; PUT is kept as a synonym with the same
// semantics, so both methods hit the same handler.
const updateHandler = wrap(async (req, res) => {
  res.json({
    data: {
      fuelRecord: await service.updateRecord(
        req.user.id,
        req.params.id,
        req.body
      ),
    },
  });
});
router.patch('/:id', updateHandler);
router.put('/:id', updateHandler);

// DELETE /api/fuel-records/:id — soft delete (D2): sets deletedAt,
// the row is kept for sync; repeat delete returns 404
router.delete(
  '/:id',
  wrap(async (req, res) => {
    await service.deleteRecord(req.user.id, req.params.id);
    res.json({ data: { deleted: true } });
  })
);

module.exports = router;
