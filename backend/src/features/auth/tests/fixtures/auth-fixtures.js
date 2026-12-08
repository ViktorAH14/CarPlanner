// backend/src/features/auth/tests/fixtures/auth-fixtures.js
/**
 * Shared test data for auth feature tests.
 *
 * @module features/auth/tests/fixtures/auth-fixtures
 */

const validPassword = 'StrongPass123!';

const buildRegisterPayload = (email, overrides = {}) => ({
  email,
  password: validPassword,
  firstName: 'Test',
  lastName: 'User',
  ...overrides,
});

module.exports = { validPassword, buildRegisterPayload };
