const authService = require('./auth.service');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/ApiError');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    throw new ApiError(400, 'Please provide full name, email address, and password');
  }

  const result = await authService.registerWithEmail({ name, email, password, role });

  res.status(201).json({
    success: true,
    message: 'Account registered successfully',
    data: result
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    throw new ApiError(400, 'Please provide both email and password');
  }

  const result = await authService.loginWithEmail(email, password);

  res.status(200).json({
    success: true,
    message: 'Sign in successful',
    data: result
  });
});

const googleAuth = asyncHandler(async (req, res) => {
  const { email, name, avatarUrl } = req.body;
  if (!email) {
    throw new ApiError(400, 'Google account email is required');
  }

  const result = await authService.loginWithGoogle({ email, name, avatarUrl });

  res.status(200).json({
    success: true,
    message: 'Google login successful',
    data: result
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user.id);

  res.status(200).json({
    success: true,
    data: user
  });
});

module.exports = {
  register,
  login,
  googleAuth,
  getMe
};
