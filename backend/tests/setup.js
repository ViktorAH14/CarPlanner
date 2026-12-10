/**
 * Global test setup for Jest.
 *
 * Prepares the test database by running Sequelize migrations instead of
 * sequelize.sync({ force: true }). Migrations are the single source of
 * schema truth (see issue #24), so tests must verify the same schema
 * that the production code runs against.
 *
 * Runs migrations through sequelize-cli as a subprocess: this keeps the
 * CLI's own config loading path separate from the app's ORM instance and
 * guarantees the same behavior as running `npm run migrate`.
 *
 * @module tests/setup
 */

const { execSync } = require('child_process');

/**
 * Runs all pending migrations against the test database.
 *
 * NODE_ENV is forced explicitly: the test script sets it, but this guard
 * keeps migrations from ever accidentally touching the development database
 * if setup.js is invoked outside `npm test`.
 *
 * @returns {void}
 */
function runMigrations() {
  execSync('npx sequelize-cli db:migrate', {
    env: { ...process.env, NODE_ENV: 'test' },
    stdio: 'inherit',
  });
}

module.exports = runMigrations;
