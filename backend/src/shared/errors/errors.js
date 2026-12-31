/**
 * Central error-code registry.
 *
 * Single source of truth for error codes, their HTTP statuses and
 * human-readable messages. Services and middleware throw errors with
 * a `.code` property; the global error handler resolves the code here.
 *
 * Rules (error-handling contract, docs/architecture/02-backend.md):
 * - every error code used anywhere in the app must be registered here;
 * - no feature-specific error constants outside this registry;
 * - known codes resolve to their registered status/message;
 * - unknown codes and errors with no code at all fall back to the
 *   registered INTERNAL_SERVER_ERROR (500); the original message is
 *   logged server-side, never returned to the client.
 */
const ERRORS = {
  CONFLICT_EMAIL_EXISTS: {
    status: 409,
    message: 'A user with this email already exists',
  },
  AUTH_INVALID_CREDENTIALS: {
    status: 401,
    message: 'Invalid email or password',
  },
  AUTH_MISSING_TOKEN: {
    status: 401,
    message: 'Access token is required',
  },
  AUTH_INVALID_TOKEN: {
    status: 401,
    message: 'Invalid or expired token',
  },

  // Fuel records feature (issues #24, #43), naming pattern VALIDATION_<FIELD>_<REASON>
  FUEL_RECORD_NOT_FOUND: {
    status: 404,
    message: 'Fuel record not found',
  },
  VALIDATION_VOLUME_REQUIRED: {
    status: 400,
    message: 'volume is required',
  },
  VALIDATION_VOLUME_POSITIVE: {
    status: 400,
    message: 'volume must be a number greater than 0',
  },
  VALIDATION_ODOMETER_REQUIRED: {
    status: 400,
    message: 'odometer is required',
  },
  VALIDATION_ODOMETER_INVALID: {
    status: 400,
    message: 'odometer must be an integer greater than or equal to 0',
  },
  VALIDATION_PRICE_REQUIRED: {
    status: 400,
    message: 'price is required',
  },
  VALIDATION_PRICE_NEGATIVE: {
    status: 400,
    message: 'price must be a number greater than or equal to 0',
  },
  VALIDATION_DATE_INVALID: {
    status: 400,
    message: 'date must be a valid ISO date (YYYY-MM-DD)',
  },
  VALIDATION_FULLTANK_INVALID: {
    status: 400,
    message: 'fullTank must be a boolean',
  },
  VALIDATION_BODY_EMPTY: {
    status: 400,
    message: 'At least one updatable field is required',
  },
  VALIDATION_CARID_INVALID: {
    status: 400,
    message: 'carId must be a valid UUID',
  },

  // Auth feature (issue #36), same VALIDATION_<CONTEXT>_<REASON> pattern
  VALIDATION_EMAIL_PASSWORD_REQUIRED: {
    status: 400,
    message: 'Email and password are required',
  },
  VALIDATION_LOGIN_CREDENTIALS_REQUIRED: {
    status: 400,
    message: 'Email and password are required',
  },

  // Malformed JSON body: client mistake, not a server failure
  VALIDATION_BODY_MALFORMED: {
    status: 400,
    message: 'Request body is not valid JSON',
  },

  // Fallback for unrecognized codes and code-less errors
  INTERNAL_SERVER_ERROR: {
    status: 500,
    message: 'Something went wrong',
  },
};

const INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR';

/**
 * Builds an error carrying a registry code. The message always comes from
 * the registry unless explicitly overridden; an unknown code is a
 * programming error and fails loudly instead of leaking a wrong status.
 *
 * @param {string} code - key of ERRORS
 * @param {Object} [details] - optional message override
 * @param {string} [details.message] - overrides the registry message
 * @returns {Error}
 */
function createError(code, details = {}) {
  const def = ERRORS[code];
  if (!def) {
    throw new Error(`Unknown error code: ${code}`);
  }
  const err = new Error(details.message || def.message);
  err.code = code;
  return err;
}

/**
 * Resolve an error to its HTTP status and message via the registry.
 *
 * - known code   -> registered status + message;
 * - unknown code -> INTERNAL_SERVER_ERROR with the registered generic
 *   message; the original message is never returned to the client and
 *   is logged by the caller (the global error handler logs every
 *   error before resolving it);
 * - no code      -> INTERNAL_SERVER_ERROR with the registered generic
 *   message.
 *
 * @param {Error} err - the error to resolve
 * @returns {{code: string, status: number, message: string}}
 */
function resolveError(err) {
  if (err && err.code && ERRORS[err.code]) {
    return {
      code: err.code,
      status: ERRORS[err.code].status,
      message: ERRORS[err.code].message,
    };
  }
  const fallback = ERRORS[INTERNAL_SERVER_ERROR];
  return {
    code: INTERNAL_SERVER_ERROR,
    status: fallback.status,
    message: fallback.message,
  };
}

module.exports = { ERRORS, resolveError, createError };
