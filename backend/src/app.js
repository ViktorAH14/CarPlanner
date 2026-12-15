/**
 * Application Entry Point
 * Sets up the main Express application instance, configures middleware,
 * and mounts API routes.
 *
 * This file acts as the bootloader for the backend server.
 * Database connection is established lazily (on first request) to avoid
 * blocking the server startup if the database is temporarily unavailable.
 *
 * @module app
 */

const express = require('express');
const cors = require('cors');
const { resolveError, createError } = require('./shared/errors/errors');
const authRoutes = require('./features/auth/auth.routes');

/**
 * Creates the main Express application instance.
 * @type {Express}
 */
const app = express();

/**
 * Enables Cross-Origin Resource Sharing (CORS).
 * Allows requests from different origins (e.g., frontend running on localhost:3000).
 * By default, allows all origins and methods in this development configuration.
 */
app.use(cors());

/**
 * Middleware to parse incoming JSON payloads.
 * Automatically populates req.body with parsed JSON data for all POST/PUT requests.
 */
app.use(express.json());

/**
 * Mounts the authentication routes under the '/api/auth' prefix.
 * All requests starting with '/api/auth' will be handled by auth.routes.js.
 *
 * Available endpoints:
 * - POST /api/auth/register
 * - POST /api/auth/login
 */
app.use('/api/auth', authRoutes);

/**
 * Mounts the fuel-records routes under the '/api/fuel-records' prefix.
 * All routes are JWT-protected at the router level (issue #24).
 */
const fuelRecordRoutes = require('./features/fuel-records/fuel-record.routes');
app.use('/api/fuel-records', fuelRecordRoutes);

const protectedRoutes = require('./routes/protected.routes');
app.use('/api/protected', protectedRoutes);

/**
 * Global Error Handler Middleware
 * Catches errors thrown by services, controllers, or other middlewares.
 * Resolves error codes through the shared registry (src/shared/errors/errors.js)
 * and formats them into JSON responses.
 * Must be the last middleware in the chain.
 *
 * @param {Error} err - The error object thrown.
 * @param {Request} req - Express request object.
 * @param {Response} res - Express request object.
 * @param {NextFunction} next - Next function (not used here).
 * @returns {void}
 */
app.use((err, req, res, next) => {
  console.error('Global Error:', err);

  // Malformed JSON: express.json() rejects it with a SyntaxError carrying
  // type = 'entity.parse.failed' — a client mistake, mapped to 400 with
  // a registry code instead of a generic 500.
  if (err && err.type === 'entity.parse.failed') {
    const resolved = resolveError(createError('VALIDATION_BODY_MALFORMED'));
    return res.status(resolved.status).json({
      error: resolved.code,
      message: resolved.message,
    });
  }

  const resolved = resolveError(err);
  return res.status(resolved.status).json({
    error: resolved.code,
    message: resolved.message,
  });
});

// Log server startup status
console.log(
  '✅ Server started. Routes mounted. DB check skipped (will happen on first request).'
);

/**
 * Exports the configured Express application instance.
 * Used by bin/www or server.js to actually listen on a port.
 *
 * @type {Express}
 */
module.exports = app;
