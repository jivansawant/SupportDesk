const User = require('../models/User');

/**
 * GET /api/users/me – returns the authenticated user's profile (excluding passwordHash).
 */
async function getMe(req, res) {
  const user = await User.findById(req.user.id).select('-passwordHash');
  if (!user) {
    return res.status(404).json({ code: 404, message: 'User not found' });
  }

  return res.status(200).json({
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  });
}

module.exports = { getMe };
