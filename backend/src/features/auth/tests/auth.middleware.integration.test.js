const request = require('supertest');
const app = require('../../../app');
const { sequelize } = require('../../../shared/db/database');

describe('Auth Middleware & Protected Routes', () => {
  let validToken;
  const userPayload = { id: 1, email: 'test@example.com' };
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      'JWT_SECRET is not set. Run tests via `npm test` / `npm run test:coverage`, which provide it.'
    );
  }

  beforeAll(() => {
    // Sign a token with the same secret the middleware verifies against
    // (provided by the test script in package.json).
    const jwt = require('jsonwebtoken');
    validToken = jwt.sign(userPayload, secret, { expiresIn: '1h' });
  });

  afterAll(async () => {
    // This suite does not touch the DB, but importing app.js pulls in the
    // database module whose connection pool keeps Jest alive — close it.
    await sequelize.close();
  });

  describe('Protected Route: /api/protected/profile', () => {
    it('should return 401 if no token is provided', async () => {
      const res = await request(app).get('/api/protected/profile');

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('AUTH_MISSING_TOKEN');
    });

    it('should return 401 if token is invalid (wrong signature)', async () => {
      // Create a token with a different secret
      const jwt = require('jsonwebtoken');
      const badToken = jwt.sign(userPayload, 'wrong_secret', {
        expiresIn: '1h',
      });

      const res = await request(app)
        .get('/api/protected/profile')
        .set('Authorization', `Bearer ${badToken}`);

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('AUTH_INVALID_TOKEN');
    });

    it('should return 401 if token is expired', async () => {
      const jwt = require('jsonwebtoken');
      // Sign a token that expired 1 hour ago
      const expiredToken = jwt.sign(userPayload, secret, { expiresIn: '-1h' });

      const res = await request(app)
        .get('/api/protected/profile')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('AUTH_INVALID_TOKEN');
    });

    it('should successfully access protected route with valid token', async () => {
      const res = await request(app)
        .get('/api/protected/profile')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.id).toBe(userPayload.id);
      expect(res.body.data.email).toBe(userPayload.email);
    });
  });

  describe('Protected Route: /api/protected/data (POST)', () => {
    it('should allow POST request with valid token and include userId', async () => {
      const res = await request(app)
        .post('/api/protected/data')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ title: 'Test Item' });

      expect(res.statusCode).toBe(200);
      expect(res.body.userId).toBe(userPayload.id);
    });

    it('should reject POST request without token', async () => {
      const res = await request(app)
        .post('/api/protected/data')
        .send({ title: 'Test Item' });

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('AUTH_MISSING_TOKEN');
    });
  });
});
