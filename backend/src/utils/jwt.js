const jwt = require('jsonwebtoken');

const ACCESS_EXPIRY = () => process.env.JWT_ACCESS_EXPIRY || '15m';
const REFRESH_EXPIRY = () => process.env.JWT_REFRESH_EXPIRY || '7d';
const ACCESS_MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getAccessSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }
  return process.env.JWT_SECRET;
}

function getRefreshSecret() {
  return process.env.JWT_REFRESH_SECRET || getAccessSecret();
}

function signAccessToken(user) {
  return jwt.sign(
    {
      id: user._id ? user._id.toString() : user.id,
      email: user.email,
      role: user.role,
    },
    getAccessSecret(),
    {
      algorithm: 'HS256',
      expiresIn: ACCESS_EXPIRY(),
    }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      id: user._id ? user._id.toString() : user.id,
      email: user.email,
      role: user.role,
      type: 'refresh',
    },
    getRefreshSecret(),
    {
      algorithm: 'HS256',
      expiresIn: REFRESH_EXPIRY(),
    }
  );
}

function getCookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: process.env.COOKIE_SAME_SITE || 'lax',
    path: process.env.COOKIE_PATH || '/',
    maxAge,
  };
}

function issueAuthTokens(res, user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  // Set httpOnly cookies (secure when COOKIE_SECURE=true behind HTTPS)
  res.cookie('accessToken', accessToken, getCookieOptions(ACCESS_MAX_AGE_MS));
  res.cookie('refreshToken', refreshToken, getCookieOptions(REFRESH_MAX_AGE_MS));

  // Also attach tokens to response headers
  res.setHeader('Authorization', `Bearer ${accessToken}`);
  res.setHeader('X-Access-Token', accessToken);
  res.setHeader('X-Refresh-Token', refreshToken);

  return { accessToken, refreshToken };
}

function clearAuthCookies(res) {
  res.cookie('accessToken', '', getCookieOptions(0));
  res.cookie('refreshToken', '', getCookieOptions(0));
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  getCookieOptions,
  issueAuthTokens,
  clearAuthCookies,
  getAccessSecret,
  getRefreshSecret,
};
