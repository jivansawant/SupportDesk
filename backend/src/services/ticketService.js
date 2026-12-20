const mongoose = require('mongoose');
const Counter = require('../models/Counter');
const Ticket = require('../models/Ticket');

const VALID_CATEGORIES = ['Hardware', 'Software', 'Network', 'Email', 'Other'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const VALID_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

const ALLOWED_TRANSITIONS = {
  Open: ['In Progress'],
  'In Progress': ['Resolved'],
  Resolved: ['Closed'],
  Closed: [],
};

const TICKET_LIST_PROJECTION = {
  ticketId: 1,
  title: 1,
  description: 1,
  category: 1,
  priority: 1,
  status: 1,
  assignedTo: 1,
  createdBy: 1,
  createdAt: 1,
  updatedAt: 1,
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

/**
 * Enforce the ticket state machine in the service layer.
 * Records both allowed and rejected transition attempts in ticket.history.
 */
async function applyStatusTransition(ticket, nextStatus, actorId) {
  const previousStatus = ticket.status;
  const isValidStatus = VALID_STATUSES.includes(nextStatus);
  const isAllowed = isValidStatus && canTransitionStatus(previousStatus, nextStatus);
  const timestamp = new Date();

  if (!isAllowed) {
    const allowedTransitions = ALLOWED_TRANSITIONS[previousStatus] || [];
    ticket.history.push({
      actor: actorId,
      action: 'status_transition_rejected',
      detail: `Rejected transition from ${previousStatus} to ${nextStatus} (allowed: ${
        allowedTransitions.length ? allowedTransitions.join(', ') : 'none'
      })`,
      timestamp,
    });
    await ticket.save();

    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        `[ticketService] Rejected status transition on ${ticket.ticketId}: ${previousStatus} -> ${nextStatus} by ${actorId}`
      );
    }

    return {
      ok: false,
      previousStatus,
      attemptedStatus: nextStatus,
      allowedTransitions,
      message: `Cannot transition from ${previousStatus} to ${nextStatus}`,
    };
  }

  ticket.status = nextStatus;
  ticket.history.push({
    actor: actorId,
    action: 'status_change',
    detail: `Status changed from ${previousStatus} to ${nextStatus}`,
    timestamp,
  });
  await ticket.save();

  if (process.env.NODE_ENV !== 'test') {
    console.info(
      `[ticketService] Status transition on ${ticket.ticketId}: ${previousStatus} -> ${nextStatus} by ${actorId}`
    );
  }

  return {
    ok: true,
    previousStatus,
    nextStatus,
    ticket,
  };
}

/**
 * Escape special regex characters to safely support free-text search queries.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parse pagination query parameters (?limit=N&skip=S or ?page=P&limit=N).
 */
function parsePagination(query = {}) {
  const rawLimit = parseInt(query.limit, 10);
  const limit = Number.isNaN(rawLimit) || rawLimit <= 0 ? 20 : Math.min(rawLimit, 100);

  let skip;
  let page;
  if (query.skip !== undefined) {
    const rawSkip = parseInt(query.skip, 10);
    skip = Number.isNaN(rawSkip) || rawSkip < 0 ? 0 : rawSkip;
    page = Math.floor(skip / limit) + 1;
  } else {
    const rawPage = parseInt(query.page, 10);
    page = Number.isNaN(rawPage) || rawPage <= 0 ? 1 : rawPage;
    skip = (page - 1) * limit;
  }

  return { limit, skip, page };
}

/**
 * Build a MongoDB filter object from query parameters (?q=&category=&priority=&status=&assignedTo=).
 */
function buildTicketFilter(query = {}, baseFilter = {}) {
  const filter = { ...baseFilter };

  if (query.category && VALID_CATEGORIES.includes(query.category)) {
    filter.category = query.category;
  }

  if (query.priority && VALID_PRIORITIES.includes(query.priority)) {
    filter.priority = query.priority;
  }

  if (query.status && VALID_STATUSES.includes(query.status)) {
    filter.status = query.status;
  }

  if (query.q && typeof query.q === 'string' && query.q.trim()) {
    const safeRegex = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [
      { ticketId: safeRegex },
      { title: safeRegex },
      { description: safeRegex },
    ];
  }

  if (query.assignedTo && baseFilter.assignedTo === undefined) {
    if (query.assignedTo === 'unassigned') {
      filter.assignedTo = null;
    } else if (mongoose.isValidObjectId(query.assignedTo)) {
      filter.assignedTo = new mongoose.Types.ObjectId(query.assignedTo);
    }
  }

  return filter;
}

/**
 * Run a MongoDB aggregation pipeline to compute ticket dashboard statistics.
 */
async function getTicketStats(matchFilter = {}) {
  const [facetResult] = await Ticket.aggregate([
    { $match: matchFilter },
    {
      $facet: {
        totalCount: [{ $count: 'count' }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        criticalCount: [
          { $match: { priority: 'Critical' } },
          { $count: 'count' },
        ],
        recentTickets: [
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          {
            $project: {
              ticketId: 1,
              title: 1,
              category: 1,
              priority: 1,
              status: 1,
              createdBy: 1,
              assignedTo: 1,
              createdAt: 1,
            },
          },
        ],
      },
    },
  ]);

  const toCountMap = (rows, keys) => {
    const map = {};
    for (const key of keys) {
      map[key] = 0;
    }
    for (const row of rows || []) {
      if (row._id !== null && row._id !== undefined) {
        map[row._id] = row.count;
      }
    }
    return map;
  };

  const total = facetResult?.totalCount?.[0]?.count || 0;
  const critical = facetResult?.criticalCount?.[0]?.count || 0;
  const byStatus = toCountMap(facetResult?.byStatus, VALID_STATUSES);
  const byCategory = toCountMap(facetResult?.byCategory, VALID_CATEGORIES);
  const byPriority = toCountMap(facetResult?.byPriority, VALID_PRIORITIES);

  return {
    total,
    open: byStatus.Open,
    inProgress: byStatus['In Progress'],
    resolved: byStatus.Resolved,
    closed: byStatus.Closed,
    critical,
    byStatus,
    byCategory,
    byPriority,
    recentTickets: facetResult?.recentTickets || [],
  };
}

module.exports = {
  VALID_CATEGORIES,
  VALID_PRIORITIES,
  VALID_STATUSES,
  ALLOWED_TRANSITIONS,
  TICKET_LIST_PROJECTION,
  generateTicketId,
  canTransitionStatus,
  applyStatusTransition,
  parsePagination,
  buildTicketFilter,
  getTicketStats,
};
