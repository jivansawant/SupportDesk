const Counter = require('../models/Counter');

const VALID_CATEGORIES = ['Hardware', 'Software', 'Network', 'Email', 'Other'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const VALID_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

const ALLOWED_TRANSITIONS = {
  Open: ['In Progress'],
  'In Progress': ['Resolved'],
  Resolved: ['Closed'],
  Closed: [],
};

/**
 * Generate a unique sequential ticketId (e.g. SD-000001) using the atomic counter.
 */
async function generateTicketId() {
  const counter = await Counter.findByIdAndUpdate(
    'ticketId',
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return `SD-${String(counter.seq).padStart(6, '0')}`;
}

/**
 * Validate whether a ticket status transition is permitted by the state machine.
 */
function canTransitionStatus(currentStatus, nextStatus) {
  const allowedNext = ALLOWED_TRANSITIONS[currentStatus];
  if (!allowedNext) {
    return false;
  }
  return allowedNext.includes(nextStatus);
}

module.exports = {
  VALID_CATEGORIES,
  VALID_PRIORITIES,
  VALID_STATUSES,
  ALLOWED_TRANSITIONS,
  generateTicketId,
  canTransitionStatus,
};
