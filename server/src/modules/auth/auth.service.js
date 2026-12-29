const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('./auth.model');
const config = require('../../config/env');
const ApiError = require('../../utils/ApiError');

/**
 * Generates JWT token for authenticated user
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
      name: user.name
    },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
};

/**
 * Ensures a default municipal admin account exists on startup
 */
const seedDefaultAdmin = async () => {
  try {
    const adminEmail = (config.admin?.email || 'admin@janshayak.gov.in').toLowerCase().trim();
    const adminPassword = config.admin?.password || 'Admin@123';
    const exists = await User.findOne({ email: adminEmail });
    if (!exists) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(adminPassword, salt);
      await User.create({
        name: 'Municipal Officer',
        email: adminEmail,
        passwordHash,
        role: 'admin',
        provider: 'local'
      });
      console.log(`👤 Default Admin seeded: ${adminEmail}`);
    }
  } catch (err) {
    console.warn(`⚠️  Admin seed warning: ${err.message}`);
  }
};

/**
 * Email & Password login
 */
const loginWithEmail = async (email, password) => {
  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const token = generateToken(user);

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl
    }
  };
};

/**
 * Register a new citizen account
 */
const registerWithEmail = async ({ name, email, password, role = 'citizen' }) => {
  if (!name || !name.trim()) {
    throw new ApiError(400, 'Full name is required');
  }
  if (!email || !email.trim()) {
    throw new ApiError(400, 'Email address is required');
  }
  if (!password || password.length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters long');
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(400, 'An account with this email already exists. Please sign in instead.');
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);
  const assignedRole = normalizedEmail === 'admin@janshayak.gov.in' ? 'admin' : (role || 'citizen');

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: assignedRole,
    provider: 'local'
  });

  const token = generateToken(user);

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl
    }
  };
};

/**
 * Google OAuth sign-in / registration
 */
const loginWithGoogle = async ({ email, name, avatarUrl }) => {
  if (!email) {
    throw new ApiError(400, 'Email is required from Google sign-in');
  }

  const normalizedEmail = email.toLowerCase().trim();
  let user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    const assignedRole = normalizedEmail === 'admin@janshayak.gov.in' ? 'admin' : 'citizen';
    user = await User.create({
      name: name || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      role: assignedRole,
      provider: 'google',
      avatarUrl: avatarUrl || ''
    });
  } else if (avatarUrl && !user.avatarUrl) {
    user.avatarUrl = avatarUrl;
    await user.save();
  }

  const token = generateToken(user);

  return {
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl
    }
  };
};

/**
 * Fetch profile by ID
 */
const getMe = async (userId) => {
  const user = await User.findById(userId).select('-passwordHash').lean();
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
};

module.exports = {
  seedDefaultAdmin,
  registerWithEmail,
  loginWithEmail,
  loginWithGoogle,
  getMe,
  generateToken
};
