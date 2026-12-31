/**
 * Auth Controller
 * Handles HTTP requests for authentication endpoints.
 * Maps routes to service layer logic and formats JSON responses with standardized error codes.
 *
 * @module features/auth/auth.controller
 */

const authService = require('./auth.service');
const { createError, resolveError } = require('../../shared/errors/errors');

/**
 * Handles user registration POST request.
 * Creates a new user and returns 201 Created.
 *
 * @param {Request} req - Express request object.
 * @param {Response} res - Express response object.
 */
exports.register = async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;

    if (!email || !password) {
      throw createError('VALIDATION_EMAIL_PASSWORD_REQUIRED');
    }

    const user = await authService.registerUser(
      email,
      password,
      firstName,
      lastName
    );

    return res.status(201).json({
      message: 'User successfully registered',
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });
  } catch (error) {
    console.error(error);
    const resolved = resolveError(error);
    return res.status(resolved.status).json({
      error: resolved.code,
      message: resolved.message,
    });
  }
};

/**
 * Handles user login POST request.
 * Verifies credentials and returns user data with JWT token.
 *
 * @param {Request} req - Express request object.
 * @param {Response} res - Express response object.
 */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw createError('VALIDATION_LOGIN_CREDENTIALS_REQUIRED');
    }

    // loginUser now returns { user, token }
    const result = await authService.loginUser(email, password);

    return res.json({
      message: 'Login successful',
      data: {
        user: result.user,
        token: result.token,
      },
    });
  } catch (error) {
    console.error(error);
    const resolved = resolveError(error);
    return res.status(resolved.status).json({
      error: resolved.code,
      message: resolved.message,
    });
  }
};
