const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authVerify = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');

/**
 * Private user routes – require valid JWT.
 */
router.get('/me', authVerify, userController.getMe);

/**
 * Admin-only user listing (e.g. GET /api/users?role=support for ticket assignment).
 */
router.get('/', authVerify, requireRole('admin'), userController.listUsers);

module.exports = router;
