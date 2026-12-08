/**
 * Central error-code registry.
 *
 * Single source of truth for error codes, their HTTP statuses and
 * human-readable messages. Services and middleware throw errors with
 * a `.code` property; the global error handler resolves the code here.
 *
 * Rules (ADR-0003):
 * - every error code used anywhere in the app must be registered here;
 * - no feature-specific error constants outside this registry;
 * - known codes resolve to their registered status/message;
 * - unknown codes fall back to INTERNAL_SERVER_ERROR (500) and keep the
 *   original error message; errors with no code at all get a generic
 *   message — internals are never invented at the response layer.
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
};

const INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR';

/**
 * Resolve an error to its HTTP status and message via the registry.
 *
 * Behavior is preserved from the previous switch-based handler:
 * - known code  -> registered status + message;
 * - unknown code -> 500 + the original err.message;
 * - no code     -> 500 + generic message.
 */
function resolveError(err) {
  if (err && err.code) {
    const known = ERRORS[err.code];
    if (known) {
      return { code: err.code, status: known.status, message: known.message };
    }
    return {
      code: INTERNAL_SERVER_ERROR,
      status: 500,
      message: err.message,
    };
  }
  return {
    code: INTERNAL_SERVER_ERROR,
    status: 500,
    message: 'Something went wrong',
  };
}

module.exports = { ERRORS, resolveError };
