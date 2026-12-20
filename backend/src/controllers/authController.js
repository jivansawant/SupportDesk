const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { issueAuthTokens, clearAuthCookies } = require('../utils/jwt');

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const BCRYPT_ROUNDS = 12;

/**
 * Register a new employee account (public endpoint).
 * POST /api/auth/register
 * Body: { email, password, name?, role? }
 * Always creates role: 'employee'; non-employee role requests receive 400.
 * Returns 201 with JWT in body, headers, and httpOnly cookies.
 */
async function register(req, res) {
  const { email, password, name, role } = req.body || {};

  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ code: 400, message: 'Email and password are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({ code: 400, message: 'Please provide a valid email address' });
  }

  if (password.length < 6) {
    return res.status(400).json({ code: 400, message: 'Password must be at least 6 characters' });
  }

  if (role !== undefined && role !== 'employee') {
    return res.status(400).json({ code: 400, message: 'Only employee accounts can be registered publicly' });
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(409).json({ code: 409, message: 'Email already registered' });
  }

  const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);

  const user = new User({
    email: normalizedEmail,
    passwordHash,
    role: 'employee',
    name: typeof name === 'string' ? name.trim() : '',
  });

  await user.save();

  const { accessToken, refreshToken } = issueAuthTokens(res, user);

  return res.status(201).json({
    token: accessToken,
    accessToken,
    refreshToken,
    user: {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    },
  });
}

/**
 * Login – verifies credentials and issues JWTs in body, headers, and httpOnly cookies.
 * POST /api/auth/login
 * Body: { email, password }
 */
async function login(req, res) {
  const { email, password } = req.body || {};

  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ code: 400, message: 'Email and password are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    return res.status(401).json({ code: 401, message: 'Invalid credentials' });
  }

  // Note: bcryptjs signature is compare(plaintext, hash)
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ code: 401, message: 'Invalid credentials' });
  }

  const { accessToken, refreshToken } = issueAuthTokens(res, user);

  return res.status(200).json({
    token: accessToken,
    accessToken,
    refreshToken,
    user: {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    },
  });
}

/**
 * Logout – clear the access and refresh token cookies.
 * POST /api/auth/logout
 */
function logout(req, res) {
  clearAuthCookies(res);
  return res.sendStatus(204);
}

module.exports = { register, login, logout };
