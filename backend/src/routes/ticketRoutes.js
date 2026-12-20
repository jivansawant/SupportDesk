const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');
const authVerify = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');

/**
 * All ticket routes require a valid JWT (authVerify middleware).
 */
router.use(authVerify);

/**
 * Aggregation stats – scoped by role (admin: all, support: assigned, employee: own).
 * Must be registered before /:id.
 */
router.get('/stats', ticketController.getStats);

/**
 * Employee-only routes.
 */
router.post('/', requireRole('employee'), ticketController.createTicket);
router.get('/mine', requireRole('employee'), ticketController.getMyTickets);

/**
 * Support-only assigned tickets list.
 */
router.get('/support', requireRole('support'), ticketController.getSupportTickets);

/**
 * Admin / support paginated & filtered ticket list.
 */
router.get('/', requireRole('admin', 'support'), ticketController.getAllTickets);

/**
 * Ticket owner, assigned/creator support, or admin.
 */
router.get('/:id', ticketController.getTicketById);

/**
 * Admin / assigned support status transition.
 */
router.patch('/:id/status', requireRole('admin', 'support'), ticketController.updateStatus);

/**
 * Admin only – assign a ticket to a support user.
 */
router.post('/:id/assign', requireRole('admin'), ticketController.assignTicket);

/**
 * Ticket owner or admin – add resolution note.
 */
router.post('/:id/notes', ticketController.addNote);

module.exports = router;
