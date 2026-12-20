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

/**
 * GET /api/users – admin only. Optional ?role=support|employee|admin filter.
 */
async function listUsers(req, res) {
  const filter = {};
  if (req.query.role && ['employee', 'support', 'admin'].includes(req.query.role)) {
    filter.role = req.query.role;
  }

  const users = await User.find(filter)
    .select('email name role createdAt')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    users: users.map((u) => ({
      id: u._id.toString(),
      email: u.email,
      name: u.name,
      role: u.role,
      createdAt: u.createdAt,
    })),
  });
}

module.exports = { getMe, listUsers };
