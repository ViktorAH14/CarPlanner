const { ERRORS, resolveError, createError } = require('../errors');

describe('errors: error-code registry', () => {
  describe('resolveError: known code', () => {
    it('resolves to the registered status and message', () => {
      const err = createError('AUTH_INVALID_CREDENTIALS');

      expect(resolveError(err)).toEqual({
        code: 'AUTH_INVALID_CREDENTIALS',
        status: ERRORS.AUTH_INVALID_CREDENTIALS.status,
        message: ERRORS.AUTH_INVALID_CREDENTIALS.message,
      });
    });
  });

  describe('resolveError: unknown code', () => {
    it('falls back to INTERNAL_SERVER_ERROR without leaking err.message', () => {
      const err = new Error('db: user lookup failed');
      err.code = 'TYPO_CODE';

      const resolved = resolveError(err);

      expect(resolved).toEqual({
        code: 'INTERNAL_SERVER_ERROR',
        status: ERRORS.INTERNAL_SERVER_ERROR.status,
        message: ERRORS.INTERNAL_SERVER_ERROR.message,
      });
      expect(resolved.message).not.toContain('db: user lookup failed');
    });
  });

  describe('resolveError: error without a code', () => {
    it('falls back to INTERNAL_SERVER_ERROR without leaking err.message', () => {
      const err = new Error('internal stack trace details');

      const resolved = resolveError(err);

      expect(resolved).toEqual({
        code: 'INTERNAL_SERVER_ERROR',
        status: ERRORS.INTERNAL_SERVER_ERROR.status,
        message: ERRORS.INTERNAL_SERVER_ERROR.message,
      });
      expect(resolved.message).not.toContain('internal stack trace details');
    });
  });

  describe('createError', () => {
    it('throws on an unregistered code', () => {
      expect(() => createError('NOT_A_CODE')).toThrow(
        'Unknown error code: NOT_A_CODE'
      );
    });
  });
});
