const request = require('supertest');
const app = require('../../../app');
const { sequelize } = require('../../../shared/db/database');
const User = require('../User');
const {
  validPassword,
  buildRegisterPayload,
} = require('./fixtures/auth-fixtures');

describe('Auth API Tests', () => {
  let registeredEmail;

  /**
   * Emails created by this suite. With migrations as the schema source
   * (no more sync force:true), the test DB persists between runs —
   * the suite cleans up its own users in afterAll.
   */
  const createdEmails = [];

  beforeAll(async () => {
    registeredEmail = `test_user_${Date.now()}@example.com`;
    createdEmails.push(registeredEmail);

    // Register a user for login tests
    await request(app)
      .post('/api/auth/register')
      .send(buildRegisterPayload(registeredEmail));
  });

  afterAll(async () => {
    await User.destroy({ where: { email: createdEmails } });
    await sequelize.close(); // fixes the "Jest did not exit" hang
  });

  describe('Registration Tests', () => {
    it('should return 400 if email or password is missing', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ password: validPassword });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_EMAIL_PASSWORD_REQUIRED');
    });

    it('should return 409 if user with the same email already exists', async () => {
      const duplicateEmail = `dup_test_${Date.now()}@example.com`;
      createdEmails.push(duplicateEmail);

      // First registration
      await request(app)
        .post('/api/auth/register')
        .send(
          buildRegisterPayload(duplicateEmail, {
            firstName: 'Dup',
            lastName: 'User',
          })
        );

      // Second registration attempt
      const res = await request(app)
        .post('/api/auth/register')
        .send(
          buildRegisterPayload(duplicateEmail, {
            password: 'AnotherPass',
            firstName: 'Other',
            lastName: 'Name',
          })
        );

      expect(res.statusCode).toBe(409);
      expect(res.body.error).toBe('CONFLICT_EMAIL_EXISTS');
    });

    it('should successfully register a new user (201)', async () => {
      const newEmail = `new_user_${Date.now()}@example.com`;
      createdEmails.push(newEmail);
      const res = await request(app)
        .post('/api/auth/register')
        .send(buildRegisterPayload(newEmail, { firstName: 'New' }));

      expect(res.statusCode).toBe(201);
      expect(res.body.data.email).toBe(newEmail);
      expect(res.body.data.firstName).toBe('New');
    });
  });

  describe('Login Tests', () => {
    it('should successfully login and return JWT token (200)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: registeredEmail, password: validPassword });

      expect(res.statusCode).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.user).toBeDefined();

      // Verify token exists and is a string
      expect(res.body.data.token).toBeDefined();
      expect(typeof res.body.data.token).toBe('string');

      // Basic sanity check: JWT has 3 parts (header.payload.signature)
      const tokenParts = res.body.data.token.split('.');
      expect(tokenParts.length).toBe(3);
    });

    it('should return 401 for incorrect password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: registeredEmail, password: 'wrong_password_123' });

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('AUTH_INVALID_CREDENTIALS');
    });

    it('should return 401 for non-existent email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent_user@fake.com', password: validPassword });

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('AUTH_INVALID_CREDENTIALS');
    });

    it('should return 400 if credentials are missing', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: registeredEmail });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_LOGIN_CREDENTIALS_REQUIRED');
    });
  });
});
