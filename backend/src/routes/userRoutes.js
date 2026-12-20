const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authVerify = require('../middleware/authMiddleware');

/**
 * Private user routes – require valid JWT.
 */
router.get('/me', authVerify, userController.getMe);

module.exports = router;
