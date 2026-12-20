/**
 * requireRole(...allowedRoles)
 * Middleware factory that checks whether req.user.role matches the allowed role(s).
 * Supports single role string (e.g. requireRole('admin')), multiple arguments
 * (e.g. requireRole('admin', 'support')), or an array (e.g. requireRole(['admin', 'support'])).
 * Returns 401 if unauthenticated, 403 if role is not permitted.
 */
function requireRole(...roles) {
  const allowedRoles = roles.flat();

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ code: 401, message: 'Not authorized' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ code: 403, message: 'Forbidden – insufficient role' });
    }
    return next();
  };
}

module.exports = requireRole;
