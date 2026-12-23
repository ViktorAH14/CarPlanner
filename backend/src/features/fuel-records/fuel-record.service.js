'use strict';

const FuelRecord = require('./FuelRecord');
const { createError } = require('../../shared/errors/errors');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_VOLUME = 999999.99; // DECIMAL(8,2)
const MAX_PRICE = 99999999.99; // DECIMAL(10,2)
const LIST_DEFAULT_LIMIT = 50;
const LIST_MAX_LIMIT = 100;

function err(code, messageOverride) {
  return createError(
    code,
    messageOverride ? { message: messageOverride } : undefined
  );
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Today's date in UTC as YYYY-MM-DD (contract: date is a UTC calendar date, D6). */
function todayUTC() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Validates the carId query filter (#43). A syntactically invalid value
 * is a client error; a valid UUID that matches nothing is just an empty
 * result (contract: the filter is not a resource reference).
 */
function validateCarId(raw) {
  if (typeof raw !== 'string' || !UUID_RE.test(raw)) {
    throw err('VALIDATION_CARID_INVALID');
  }
  return raw;
}

function validateDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    throw err('VALIDATION_DATE_INVALID', 'date');
  }
  // Calendar validity: reject 2026-02-30, not just a wrong shape.
  const parsed = new Date(`${value}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw err('VALIDATION_DATE_INVALID', 'date');
  }
  return value;
}

/**
 * Validates one updatable field of a payload. Used by create (where
 * volume/odometer/price are required) and by PUT (partial update, where
 * only present fields are validated).
 *
 * @returns {Object} the patch { field: normalizedValue }
 */
function validateField(name, value) {
  switch (name) {
    case 'volume': {
      if (!isFiniteNumber(value) || value <= 0 || value > MAX_VOLUME) {
        throw err('VALIDATION_VOLUME_POSITIVE', 'volume');
      }
      return { volume: value };
    }
    case 'odometer': {
      if (!isFiniteNumber(value) || !Number.isInteger(value) || value < 0) {
        throw err('VALIDATION_ODOMETER_INVALID', 'odometer');
      }
      return { odometer: value };
    }
    case 'price': {
      if (!isFiniteNumber(value) || value < 0 || value > MAX_PRICE) {
        throw err('VALIDATION_PRICE_NEGATIVE', 'price');
      }
      return { price: value };
    }
    case 'date': {
      return { date: validateDate(value) };
    }
    case 'fullTank': {
      if (typeof value !== 'boolean') {
        throw err('VALIDATION_FULLTANK_INVALID', 'fullTank');
      }
      return { fullTank: value };
    }
    default:
      // id, userId, carId and unknown fields are ignored (contract, D4)
      return {};
  }
}

/**
 * Validates a full create payload per the contract:
 * volume, odometer, price are required; date defaults to "now" (D6);
 * fullTank defaults to false (D7). id, userId, carId in the body are ignored.
 */
function validateCreatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw err('VALIDATION_BODY_EMPTY');
  }

  if (body.volume === undefined || body.volume === null) {
    throw err('VALIDATION_VOLUME_REQUIRED', 'volume');
  }
  if (body.odometer === undefined || body.odometer === null) {
    throw err('VALIDATION_ODOMETER_REQUIRED', 'odometer');
  }
  if (body.price === undefined || body.price === null) {
    throw err('VALIDATION_PRICE_REQUIRED', 'price');
  }

  const data = {};
  for (const field of ['volume', 'odometer', 'price']) {
    Object.assign(data, validateField(field, body[field]));
  }
  data.date =
    body.date === undefined || body.date === null || body.date === ''
      ? todayUTC()
      : validateDate(body.date);
  data.fullTank =
    body.fullTank === undefined || body.fullTank === null
      ? false
      : validateField('fullTank', body.fullTank).fullTank;

  return data;
}

/**
 * Validates a partial update payload: only present fields are validated,
 * at least one updatable field must be present (VALIDATION_BODY_EMPTY).
 */
function validateUpdatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw err('VALIDATION_BODY_EMPTY');
  }
  const patch = {};
  for (const field of ['volume', 'odometer', 'price', 'date', 'fullTank']) {
    if (body[field] !== undefined && body[field] !== null) {
      Object.assign(patch, validateField(field, body[field]));
    }
  }
  if (Object.keys(patch).length === 0) {
    throw err('VALIDATION_BODY_EMPTY');
  }
  return patch;
}

/**
 * Serializes a record per the contract: decimals as JSON numbers (D5),
 * deletedAt never present (D2), id as a UUID string (D1).
 */
function toClientJSON(record) {
  return {
    id: record.id,
    userId: record.userId,
    carId: record.carId,
    date: record.date,
    volume: Number(record.volume),
    odometer: record.odometer,
    price: Number(record.price),
    fullTank: record.fullTank,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

async function createRecord(userId, body) {
  const data = validateCreatePayload(body);
  const record = await FuelRecord.create({ ...data, userId });
  return toClientJSON(record);
}

async function listRecords(userId, query) {
  const rawLimit = query.limit === undefined ? undefined : Number(query.limit);
  const rawOffset =
    query.offset === undefined ? undefined : Number(query.offset);

  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= LIST_MAX_LIMIT
      ? rawLimit
      : LIST_DEFAULT_LIMIT; // out-of-range falls back to the default (contract)
  const offset = Number.isInteger(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

  // carId filter (#43): an empty ?carId= counts as omitted (clients often
  // send the parameter with no value); anything non-UUID is a 400.
  const carId =
    query.carId === undefined || query.carId === ''
      ? undefined
      : validateCarId(query.carId);

  const where = { userId };
  if (carId !== undefined) {
    where.carId = carId;
  }

  const { rows, count } = await FuelRecord.findAndCountAll({
    where,
    order: [
      ['date', 'DESC'],
      ['createdAt', 'DESC'],
    ], // contract sort
    limit,
    offset,
  });

  return {
    items: rows.map(r => ({ fuelRecord: toClientJSON(r) })),
    total: count,
    limit,
    offset,
  };
}

function assertUuid(rawId) {
  if (typeof rawId !== 'string' || !UUID_RE.test(rawId)) {
    throw err('FUEL_RECORD_NOT_FOUND');
  }
  return rawId;
}

async function getRecord(userId, rawId) {
  const record = await FuelRecord.findOne({
    where: { id: assertUuid(rawId), userId },
  });
  if (!record) {
    // Same code for missing and foreign records — no existence leak.
    throw err('FUEL_RECORD_NOT_FOUND');
  }
  return record;
}

async function updateRecord(userId, rawId, body) {
  const record = await getRecord(userId, rawId); // ownership check inside
  const patch = validateUpdatePayload(body);
  await record.update(patch); // updatedAt is bumped by Sequelize timestamps
  return toClientJSON(record);
}

async function deleteRecord(userId, rawId) {
  const record = await getRecord(userId, rawId);
  // paranoid: true — destroy() sets deleted_at, the row is kept for sync.
  // Already-deleted records are excluded from reads, so a second delete
  // never reaches this line: getRecord throws FUEL_RECORD_NOT_FOUND.
  await record.destroy();
}

module.exports = {
  createRecord,
  listRecords,
  getRecord,
  updateRecord,
  deleteRecord,
  toClientJSON,
};
