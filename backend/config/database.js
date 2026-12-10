'use strict';

/**
 * Sequelize CLI configuration.
 *
 * Mirrors shared/db/database.js: picks the connection URL by NODE_ENV,
 * so migrations always target the same database the app connects to.
 * The URL itself comes from the environment (docker-compose sets both
 * DATABASE_URL and TEST_DATABASE_URL).
 *
 * @module config/database
 */

const dbUrl =
  process.env.NODE_ENV === 'test'
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;

if (!dbUrl) {
  throw new Error(
    '❌ Configuration Error: DATABASE_URL or TEST_DATABASE_URL environment variable is missing'
  );
}

module.exports = {
  development: { url: dbUrl, dialect: 'postgres', logging: false },
  test: { url: dbUrl, dialect: 'postgres', logging: false },
  production: { url: dbUrl, dialect: 'postgres', logging: false },
};
