const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const {
  VALID_CATEGORIES,
  VALID_PRIORITIES,
  VALID_STATUSES,
  generateTicketId,
  canTransitionStatus,
} = require('../services/ticketService');

/**
 * POST /api/tickets – create a ticket (employees only)
 * Body: { title, description, category, priority }
 */
async function createTicket(req, res) {
  const { title, description, category, priority } = req.body || {};

  if (!title || !description || !category || !priority) {
    return res.status(400).json({ code: 400, message: 'Missing required fields' });
  }

  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ code: 400, message: 'Title must be a non-empty string' });
  }

  if (typeof description !== 'string' || description.trim().length < 20) {
    return res.status(400).json({ code: 400, message: 'Description must be at least 20 characters' });
  }

  if (!VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ code: 400, message: 'Invalid category' });
  }

  if (!VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ code: 400, message: 'Invalid priority' });
  }

  const ticketId = await generateTicketId();

  const ticket = new Ticket({
    ticketId,
    title: title.trim(),
    description: description.trim(),
    category,
    priority,
    status: 'Open',
    assignedTo: null,
    createdBy: req.user.id,
    notes: [],
    history: [
      {
        actor: req.user.id,
        action: 'created',
        detail: `Ticket ${ticketId} created with priority ${priority}`,
        timestamp: new Date(),
      },
    ],
  });

  await ticket.save();

  return res.status(201).json(ticket);
}

/**
 * GET /api/tickets/mine – employee sees only their own tickets.
 * Supports pagination via limit/skip (or page/limit).
 */
async function getMyTickets(req, res) {
  const rawLimit = parseInt(req.query.limit, 10);
  const limit = Number.isNaN(rawLimit) || rawLimit <= 0 ? 20 : Math.min(rawLimit, 100);

  let skip;
  let page;
  if (req.query.skip !== undefined) {
    const rawSkip = parseInt(req.query.skip, 10);
    skip = Number.isNaN(rawSkip) || rawSkip < 0 ? 0 : rawSkip;
    page = Math.floor(skip / limit) + 1;
  } else {
    const rawPage = parseInt(req.query.page, 10);
    page = Number.isNaN(rawPage) || rawPage <= 0 ? 1 : rawPage;
    skip = (page - 1) * limit;
  }

  const filter = { createdBy: req.user.id };

  const [tickets, total] = await Promise.all([
    Ticket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Ticket.countDocuments(filter),
  ]);

  return res.status(200).json({
    tickets,
    total,
    limit,
    skip,
    page,
    pages: Math.ceil(total / limit) || 1,
  });
}

/**
 * GET /api/tickets/:id – view a single ticket.
 * - employee: only if createdBy === user.id
 * - support: only if assignedTo === user.id OR createdBy === user.id
 * - admin: all tickets
 */
async function getTicketById(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ code: 400, message: 'Invalid ticket ID' });
  }

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    return res.status(404).json({ code: 404, message: 'Ticket not found' });
  }

  const isCreator = ticket.createdBy.toString() === req.user.id;
  const isAssignee = Boolean(ticket.assignedTo && ticket.assignedTo.toString() === req.user.id);

  if (req.user.role === 'employee' && !isCreator) {
    return res.status(403).json({ code: 403, message: 'Not authorized to view this ticket' });
  }

  if (req.user.role === 'support' && !isAssignee && !isCreator) {
    return res.status(403).json({ code: 403, message: 'Not authorized to view this ticket' });
  }

  return res.status(200).json(ticket);
}

/**
 * PATCH /api/tickets/:id/status – change ticket status (admin or assigned support).
 * Body: { status }
 * Enforces state machine: Open → In Progress → Resolved → Closed.
 */
async function updateStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ code: 400, message: 'Invalid ticket ID' });
  }

  const { status } = req.body || {};
  if (!status || typeof status !== 'string') {
    return res.status(400).json({ code: 400, message: 'Status is required' });
  }

  if (req.user.role !== 'admin' && req.user.role !== 'support') {
    return res.status(403).json({ code: 403, message: 'Only admin or support can change status' });
  }

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    return res.status(404).json({ code: 404, message: 'Ticket not found' });
  }

  if (
    req.user.role === 'support' &&
    (!ticket.assignedTo || ticket.assignedTo.toString() !== req.user.id)
  ) {
    return res.status(403).json({ code: 403, message: 'Support can only modify their own assigned tickets' });
  }

  if (!VALID_STATUSES.includes(status) || !canTransitionStatus(ticket.status, status)) {
    return res.status(409).json({
      code: 409,
      message: `Cannot transition from ${ticket.status} to ${status}`,
    });
  }

  const previousStatus = ticket.status;
  ticket.status = status;
  ticket.history.push({
    actor: req.user.id,
    action: 'status_change',
    detail: `Status changed from ${previousStatus} to ${status}`,
    timestamp: new Date(),
  });

  await ticket.save();

  return res.status(200).json({
    ticketId: ticket.ticketId,
    status: ticket.status,
    history: ticket.history,
  });
}

/**
 * POST /api/tickets/:id/assign – admin assigns a support user.
 * Body: { supportUserId }
 */
async function assignTicket(req, res) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: 'Only admin can assign tickets' });
  }

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ code: 400, message: 'Invalid ticket ID' });
  }

  const { supportUserId } = req.body || {};
  if (!supportUserId || !mongoose.isValidObjectId(supportUserId)) {
    return res.status(400).json({ code: 400, message: 'Valid supportUserId is required' });
  }

  const supportUser = await User.findById(supportUserId);
  if (!supportUser || supportUser.role !== 'support') {
    return res.status(400).json({ code: 400, message: 'Invalid support user ID' });
  }

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    return res.status(404).json({ code: 404, message: 'Ticket not found' });
  }

  ticket.assignedTo = supportUser._id;
  ticket.history.push({
    actor: req.user.id,
    action: 'assignment',
    detail: `Ticket assigned to support ${supportUser.email}`,
    timestamp: new Date(),
  });

  await ticket.save();

  return res.status(200).json({
    ticketId: ticket.ticketId,
    assignedTo: supportUser._id.toString(),
    assignedToEmail: supportUser.email,
    history: ticket.history,
  });
}

/**
 * POST /api/tickets/:id/notes – add a resolution note (ticket owner or admin).
 * Body: { note }
 */
async function addNote(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ code: 400, message: 'Invalid ticket ID' });
  }

  const { note } = req.body || {};
  if (!note || typeof note !== 'string' || !note.trim()) {
    return res.status(400).json({ code: 400, message: 'Note text is required' });
  }

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    return res.status(404).json({ code: 404, message: 'Ticket not found' });
  }

  if (req.user.role !== 'admin' && ticket.createdBy.toString() !== req.user.id) {
    return res.status(403).json({ code: 403, message: 'Not authorized to add notes' });
  }

  const trimmedNote = note.trim();
  const timestamp = new Date();

  ticket.notes.push({
    author: req.user.id,
    text: trimmedNote,
    timestamp,
  });

  ticket.history.push({
    actor: req.user.id,
    action: 'note_added',
    detail: trimmedNote,
    timestamp,
  });

  await ticket.save();

  const savedNote = ticket.notes[ticket.notes.length - 1];

  return res.status(201).json({
    ticketId: ticket.ticketId,
    note: savedNote,
    notes: ticket.notes,
    history: ticket.history,
  });
}

module.exports = {
  createTicket,
  getMyTickets,
  getTicketById,
  updateStatus,
  assignTicket,
  addNote,
};
