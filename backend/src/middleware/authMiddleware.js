const jwt = require('jsonwebtoken');
const { getAccessSecret } = require('../utils/jwt');

/**
 * authVerify(req, res, next)
 * Extracts JWT from req.cookies.accessToken (falls back to Authorization Bearer header),
 * verifies HS256 signature, and attaches req.user = { id, email, role }.
 * Returns 401 if missing or invalid.
 */
const authVerify = (req, res, next) => {
  let token = req.cookies && req.cookies.accessToken;

  if (
    !token &&
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ code: 401, message: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, getAccessSecret(), {
      algorithms: ['HS256'],
    });
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
    return next();
  } catch (error) {
    return res.status(401).json({ code: 401, message: 'Not authorized, token failed' });
  }
};

module.exports = authVerify;
