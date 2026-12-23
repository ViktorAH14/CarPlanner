'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const app = require('../../../app');
const { sequelize } = require('../../../shared/db/database');
const User = require('../../auth/User');
const FuelRecord = require('../FuelRecord');

/** Fresh user per test — no shared state, no cross-suite truncation races. */
const createdUserIds = [];

async function makeUser() {
  const email = `fr_${Date.now()}_${Math.random().toString(36).slice(2)}@test.local`;
  const user = await User.create({
    email,
    passwordHash: await bcrypt.hash('Passw0rd!', 10),
  });
  createdUserIds.push(user.id);
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return { user, token };
}

function payload(overrides = {}) {
  return {
    date: '2026-12-01',
    volume: 42.5,
    odometer: 87400,
    price: 2455.0,
    fullTank: true,
    ...overrides,
  };
}

const CAR_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

describe('Fuel records API', () => {
  afterAll(async () => {
    await FuelRecord.destroy({
      where: { userId: createdUserIds },
      force: true,
    });
    await User.destroy({ where: { id: createdUserIds } });
    await sequelize.close(); // also fixes the "Jest did not exit" hang
  });

  test('creates a record with the contract envelope', async () => {
    const { user, token } = await makeUser();
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());

    expect(res.status).toBe(201);
    const fr = res.body.data.fuelRecord;
    expect(fr.id).toMatch(/^[0-9a-f-]{36}$/i); // UUID v4 (D1)
    expect(fr.userId).toBe(user.id);
    expect(fr.carId).toBeNull(); // D4: ignored in body, defaults to null
    expect(fr.date).toBe('2026-12-01');
    expect(fr.volume).toBe(42.5); // number, not string (D5)
    expect(fr.odometer).toBe(87400);
    expect(fr.price).toBe(2455.0);
    expect(fr.fullTank).toBe(true);
    expect(fr).not.toHaveProperty('deletedAt'); // D2
  });

  test('rejects a request without a token', async () => {
    const res = await request(app).post('/api/fuel-records').send(payload());
    expect(res.status).toBe(401);
  });

  test('rejects missing volume', async () => {
    const { token } = await makeUser();
    const body = payload();
    delete body.volume;
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_VOLUME_REQUIRED');
  });

  test('rejects non-positive volume', async () => {
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload({ volume: 0 }));

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_VOLUME_POSITIVE');
  });

  test('rejects a non-integer odometer', async () => {
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload({ odometer: 87400.5 }));

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ODOMETER_INVALID');
  });

  test('rejects a negative price (zero is allowed)', async () => {
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload({ price: -1 }));

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_PRICE_NEGATIVE');
  });

  test('rejects an invalid date and defaults an omitted one', async () => {
    const { token } = await makeUser();

    const bad = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload({ date: '01.12.2026' }));
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('VALIDATION_DATE_INVALID');

    const omitted = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send({ volume: 10, odometer: 1000, price: 500 });
    expect(omitted.status).toBe(201);
    expect(omitted.body.data.fuelRecord.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('rejects a non-boolean fullTank', async () => {
    const { token } = await makeUser();
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload({ fullTank: 'yes' }));

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_FULLTANK_INVALID');
  });

  test('lists only the owner records with pagination, sorted by date DESC', async () => {
    const { user, token } = await makeUser();
    await makeUser(); // another user's data must not leak into the list
    await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload({ date: '2026-12-01' }));
    await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(
        payload({
          date: '2026-12-02',
          odometer: 87500,
          price: 2100,
          volume: 35,
        })
      );

    const res = await request(app)
      .get('/api/fuel-records?limit=1&offset=0')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].fuelRecord.date).toBe('2026-12-02');
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.limit).toBe(1);
    expect(res.body.data.offset).toBe(0);
    expect(
      res.body.data.items.every(i => i.fuelRecord.userId === user.id)
    ).toBe(true);
  });

  test('falls back to pagination defaults on out-of-range values', async () => {
    const { token } = await makeUser();
    const res = await request(app)
      .get('/api/fuel-records?limit=9999&offset=-5')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.limit).toBe(50);
    expect(res.body.data.offset).toBe(0);
  });

  test("hides another user's record", async () => {
    const { token } = await makeUser();
    const { user: otherUser } = await makeUser();
    const created = await FuelRecord.create({
      userId: otherUser.id,
      ...payload(),
    });

    const res = await request(app)
      .get(`/api/fuel-records/${created.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('FUEL_RECORD_NOT_FOUND');
  });

  test('updates a record partially and bumps updatedAt', async () => {
    const { token } = await makeUser();
    const created = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());

    const before = created.body.data.fuelRecord;

    const res = await request(app)
      .put(`/api/fuel-records/${before.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ volume: 45.5 });

    expect(res.status).toBe(200);
    expect(res.body.data.fuelRecord.volume).toBe(45.5);
    expect(res.body.data.fuelRecord.odometer).toBe(before.odometer); // untouched
    expect(res.body.data.fuelRecord.updatedAt >= before.updatedAt).toBe(true);
  });

  test('rejects an empty PUT body', async () => {
    const { token } = await makeUser();
    const created = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());

    const res = await request(app)
      .put(`/api/fuel-records/${created.body.data.fuelRecord.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 999, carId: 'something' }); // only non-updatable fields

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_BODY_EMPTY');
  });

  test('soft-deletes: hides the record and returns 404 on repeat delete', async () => {
    const { token } = await makeUser();
    const created = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());
    const id = created.body.data.fuelRecord.id;

    const del = await request(app)
      .delete(`/api/fuel-records/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    expect(del.body.data.deleted).toBe(true);

    // Row is kept for sync (D2) but invisible everywhere:
    const gone = await request(app)
      .get(`/api/fuel-records/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(gone.status).toBe(404);

    // Idempotency note of the contract: repeat delete -> 404.
    const again = await request(app)
      .delete(`/api/fuel-records/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(again.status).toBe(404);
    expect(again.body.error).toBe('FUEL_RECORD_NOT_FOUND');
  });

  test('rejects a payload without odometer', async () => {
    const { token } = await makeUser();
    const body = payload();
    delete body.odometer;
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_ODOMETER_REQUIRED');
  });

  test('rejects a payload without price', async () => {
    const { token } = await makeUser();
    const body = payload();
    delete body.price;
    const res = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_PRICE_REQUIRED');
  });

  test('updates a record via PATCH with the same semantics as PUT', async () => {
    const { token } = await makeUser();
    const created = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());

    const before = created.body.data.fuelRecord;

    const res = await request(app)
      .patch(`/api/fuel-records/${before.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ volume: 55.5 });

    expect(res.status).toBe(200);
    const fr = res.body.data.fuelRecord;
    expect(fr.volume).toBe(55.5);
    expect(fr.odometer).toBe(before.odometer); // untouched
    expect(fr.price).toBe(before.price);
    expect(fr.date).toBe(before.date);
    expect(fr.updatedAt >= before.updatedAt).toBe(true);
  });

  test('rejects an empty PATCH body like PUT does', async () => {
    const { token } = await makeUser();
    const created = await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());

    const res = await request(app)
      .patch(`/api/fuel-records/${created.body.data.fuelRecord.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 999, carId: 'something' }); // only non-updatable fields

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_BODY_EMPTY');
  });

  test('filters the list by carId and keeps cross-user isolation', async () => {
    const { user, token } = await makeUser();
    const { user: otherUser } = await makeUser();

    // Two own records with the car, one without, one foreign record
    // with the same carId — only the first two must come back.
    await FuelRecord.create({
      userId: user.id,
      carId: CAR_ID,
      ...payload({ date: '2026-12-01' }),
    });
    await FuelRecord.create({
      userId: user.id,
      carId: CAR_ID,
      ...payload({ date: '2026-12-02', volume: 35 }),
    });
    await FuelRecord.create({
      userId: user.id,
      ...payload({ date: '2026-12-03' }),
    });
    await FuelRecord.create({
      userId: otherUser.id,
      carId: CAR_ID,
      ...payload({ date: '2026-12-04' }),
    });

    const res = await request(app)
      .get(`/api/fuel-records?carId=${CAR_ID}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.items.every(i => i.fuelRecord.carId === CAR_ID)).toBe(
      true
    );
    expect(
      res.body.data.items.every(i => i.fuelRecord.userId === user.id)
    ).toBe(true);
  });

  test('combines the carId filter with pagination and a filtered total', async () => {
    const { user, token } = await makeUser();
    for (const date of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      await FuelRecord.create({
        userId: user.id,
        carId: CAR_ID,
        ...payload({ date }),
      });
    }

    const res = await request(app)
      .get(`/api/fuel-records?carId=${CAR_ID}&limit=2&offset=1`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.total).toBe(3); // filtered count, not the page size
    expect(res.body.data.items[0].fuelRecord.date).toBe('2026-12-02');
  });

  test('rejects a non-UUID carId with the registry code', async () => {
    const { token } = await makeUser();
    const res = await request(app)
      .get('/api/fuel-records?carId=not-a-uuid')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('VALIDATION_CARID_INVALID');
  });

  test('treats a valid unknown carId as an empty result and an empty one as omitted', async () => {
    const { token } = await makeUser();
    await request(app)
      .post('/api/fuel-records')
      .set('Authorization', `Bearer ${token}`)
      .send(payload());

    const unknown = await request(app)
      .get(`/api/fuel-records?carId=00000000-0000-4000-8000-000000000000`)
      .set('Authorization', `Bearer ${token}`);
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.items).toHaveLength(0);
    expect(unknown.body.data.total).toBe(0);

    const empty = await request(app)
      .get('/api/fuel-records?carId=')
      .set('Authorization', `Bearer ${token}`);
    expect(empty.status).toBe(200);
    expect(empty.body.data.items).toHaveLength(1);
  });
});
