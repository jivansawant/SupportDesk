const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const { signAccessToken } = require('../src/utils/jwt');

async function createUserWithRole(email, role) {
  const passwordHash = bcrypt.hashSync('Password123!', 12);
  const user = await User.create({ email, passwordHash, role, name: `${role} user` });
  const token = signAccessToken(user);
  return { user, token, cookie: `accessToken=${token}` };
}

const VALID_TICKET_PAYLOAD = {
  title: 'Laptop fails to boot after update',
  description: 'After applying the latest OS patch my company laptop gets stuck on the loading screen.',
  category: 'Hardware',
  priority: 'High',
};

describe('Ticket CRUD, Status Transitions, Assignment & Notes API', () => {
  let employee1;
  let employee2;
  let support1;
  let support2;
  let admin;

  beforeEach(async () => {
    employee1 = await createUserWithRole('emp1@test.com', 'employee');
    employee2 = await createUserWithRole('emp2@test.com', 'employee');
    support1 = await createUserWithRole('sup1@test.com', 'support');
    support2 = await createUserWithRole('sup2@test.com', 'support');
    admin = await createUserWithRole('admin@test.com', 'admin');
  });

  describe('POST /api/tickets', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/tickets').send(VALID_TICKET_PAYLOAD);
      expect(res.status).toBe(401);
    });

    it('creates ticket with sequential ticketId, Open status, assignedTo null', async () => {
      const res1 = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send(VALID_TICKET_PAYLOAD);

      expect(res1.status).toBe(201);
      expect(res1.body.ticketId).toBe('SD-000001');
      expect(res1.body.status).toBe('Open');
      expect(res1.body.assignedTo).toBeNull();
      expect(res1.body.createdBy).toBe(employee1.user._id.toString());
      expect(res1.body.history).toHaveLength(1);

      const res2 = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send({ ...VALID_TICKET_PAYLOAD, title: 'Second ticket issue' });

      expect(res2.status).toBe(201);
      expect(res2.body.ticketId).toBe('SD-000002');
    });

    it('validates required fields, description length, category and priority enums', async () => {
      const missingRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send({ title: 'Only title' });
      expect(missingRes.status).toBe(400);

      const shortDesc = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send({ ...VALID_TICKET_PAYLOAD, description: 'Too short' });
      expect(shortDesc.status).toBe(400);

      const badCat = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send({ ...VALID_TICKET_PAYLOAD, category: 'InvalidCat' });
      expect(badCat.status).toBe(400);

      const badPrio = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send({ ...VALID_TICKET_PAYLOAD, priority: 'Urgent' });
      expect(badPrio.status).toBe(400);
    });

    it('denies non-employees with 403', async () => {
      const supRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', support1.cookie)
        .send(VALID_TICKET_PAYLOAD);
      expect(supRes.status).toBe(403);

      const adminRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', admin.cookie)
        .send(VALID_TICKET_PAYLOAD);
      expect(adminRes.status).toBe(403);
    });
  });

  describe('GET /api/tickets/mine', () => {
    it('returns only the employee own tickets with limit/skip pagination', async () => {
      for (let i = 1; i <= 3; i += 1) {
        await request(app)
          .post('/api/tickets')
          .set('Cookie', employee1.cookie)
          .send({ ...VALID_TICKET_PAYLOAD, title: `Employee 1 Ticket ${i}` });
      }
      await request(app)
        .post('/api/tickets')
        .set('Cookie', employee2.cookie)
        .send({ ...VALID_TICKET_PAYLOAD, title: 'Employee 2 Ticket' });

      const res = await request(app)
        .get('/api/tickets/mine?limit=2&skip=1')
        .set('Cookie', employee1.cookie);

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(3);
      expect(res.body.limit).toBe(2);
      expect(res.body.skip).toBe(1);
      expect(res.body.tickets).toHaveLength(2);
      expect(
        res.body.tickets.every((t) => t.createdBy === employee1.user._id.toString())
      ).toBe(true);
    });

    it('denies non-employees with 403', async () => {
      const res = await request(app)
        .get('/api/tickets/mine')
        .set('Cookie', support1.cookie);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/tickets/:id', () => {
    let ticket;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send(VALID_TICKET_PAYLOAD);
      ticket = createRes.body;
    });

    it('allows owner employee and admin, denies other employee and unassigned support', async () => {
      expect((await request(app).get(`/api/tickets/${ticket._id}`).set('Cookie', employee1.cookie)).status).toBe(200);
      expect((await request(app).get(`/api/tickets/${ticket._id}`).set('Cookie', admin.cookie)).status).toBe(200);
      expect((await request(app).get(`/api/tickets/${ticket._id}`).set('Cookie', employee2.cookie)).status).toBe(403);
      expect((await request(app).get(`/api/tickets/${ticket._id}`).set('Cookie', support1.cookie)).status).toBe(403);
    });

    it('allows assigned support and denies other support', async () => {
      await request(app)
        .post(`/api/tickets/${ticket._id}/assign`)
        .set('Cookie', admin.cookie)
        .send({ supportUserId: support1.user._id.toString() });

      expect((await request(app).get(`/api/tickets/${ticket._id}`).set('Cookie', support1.cookie)).status).toBe(200);
      expect((await request(app).get(`/api/tickets/${ticket._id}`).set('Cookie', support2.cookie)).status).toBe(403);
    });

    it('allows support to read a ticket where createdBy matches their own id', async () => {
      const supTicket = await Ticket.create({
        ticketId: 'SD-999999',
        ...VALID_TICKET_PAYLOAD,
        createdBy: support1.user._id,
        assignedTo: null,
      });

      const res = await request(app)
        .get(`/api/tickets/${supTicket._id}`)
        .set('Cookie', support1.cookie);
      expect(res.status).toBe(200);
    });

    it('returns 400 for invalid ObjectId and 404 when not found', async () => {
      expect((await request(app).get('/api/tickets/not-an-id').set('Cookie', admin.cookie)).status).toBe(400);
      expect(
        (await request(app).get('/api/tickets/64b64c6b6b6b6b6b6b6b6b6b').set('Cookie', admin.cookie)).status
      ).toBe(404);
    });
  });

  describe('POST /api/tickets/:id/assign', () => {
    let ticket;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send(VALID_TICKET_PAYLOAD);
      ticket = createRes.body;
    });

    it('allows admin to assign a support user and records history', async () => {
      const res = await request(app)
        .post(`/api/tickets/${ticket._id}/assign`)
        .set('Cookie', admin.cookie)
        .send({ supportUserId: support1.user._id.toString() });

      expect(res.status).toBe(200);
      expect(res.body.assignedTo).toBe(support1.user._id.toString());
      expect(res.body.assignedToEmail).toBe('sup1@test.com');
      expect(res.body.history.some((h) => h.action === 'assignment')).toBe(true);
    });

    it('rejects non-admin callers with 403', async () => {
      const empRes = await request(app)
        .post(`/api/tickets/${ticket._id}/assign`)
        .set('Cookie', employee1.cookie)
        .send({ supportUserId: support1.user._id.toString() });
      expect(empRes.status).toBe(403);

      const supRes = await request(app)
        .post(`/api/tickets/${ticket._id}/assign`)
        .set('Cookie', support1.cookie)
        .send({ supportUserId: support1.user._id.toString() });
      expect(supRes.status).toBe(403);
    });

    it('rejects assigning to a non-support user with 400', async () => {
      const res = await request(app)
        .post(`/api/tickets/${ticket._id}/assign`)
        .set('Cookie', admin.cookie)
        .send({ supportUserId: employee2.user._id.toString() });
      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/tickets/:id/status', () => {
    let ticket;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send(VALID_TICKET_PAYLOAD);
      ticket = createRes.body;

      await request(app)
        .post(`/api/tickets/${ticket._id}/assign`)
        .set('Cookie', admin.cookie)
        .send({ supportUserId: support1.user._id.toString() });
    });

    it('enforces valid state machine transitions and logs old -> new status', async () => {
      // Open -> In Progress (assigned support)
      const r1 = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', support1.cookie)
        .send({ status: 'In Progress' });
      expect(r1.status).toBe(200);
      expect(r1.body.status).toBe('In Progress');
      expect(r1.body.history[r1.body.history.length - 1].detail).toBe(
        'Status changed from Open to In Progress'
      );

      // In Progress -> Resolved (admin)
      const r2 = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', admin.cookie)
        .send({ status: 'Resolved' });
      expect(r2.status).toBe(200);
      expect(r2.body.status).toBe('Resolved');

      // Resolved -> Closed (assigned support)
      const r3 = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', support1.cookie)
        .send({ status: 'Closed' });
      expect(r3.status).toBe(200);
      expect(r3.body.status).toBe('Closed');

      // Closed -> Open (illegal)
      const r4 = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', admin.cookie)
        .send({ status: 'Open' });
      expect(r4.status).toBe(409);
    });

    it('rejects skipping states with 409', async () => {
      const res = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', admin.cookie)
        .send({ status: 'Resolved' });
      expect(res.status).toBe(409);
    });

    it('denies employee and unassigned support with 403', async () => {
      const empRes = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', employee1.cookie)
        .send({ status: 'In Progress' });
      expect(empRes.status).toBe(403);

      const sup2Res = await request(app)
        .patch(`/api/tickets/${ticket._id}/status`)
        .set('Cookie', support2.cookie)
        .send({ status: 'In Progress' });
      expect(sup2Res.status).toBe(403);
    });
  });

  describe('POST /api/tickets/:id/notes', () => {
    let ticket;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/tickets')
        .set('Cookie', employee1.cookie)
        .send(VALID_TICKET_PAYLOAD);
      ticket = createRes.body;
    });

    it('allows owner and admin to add notes stored with author, timestamp, and history', async () => {
      const ownerRes = await request(app)
        .post(`/api/tickets/${ticket._id}/notes`)
        .set('Cookie', employee1.cookie)
        .send({ note: 'Issue started right after rebooting.' });

      expect(ownerRes.status).toBe(201);
      expect(ownerRes.body.notes).toHaveLength(1);
      expect(ownerRes.body.notes[0].author).toBe(employee1.user._id.toString());
      expect(ownerRes.body.notes[0].text).toBe('Issue started right after rebooting.');
      expect(ownerRes.body.notes[0].timestamp).toBeTruthy();
      expect(ownerRes.body.history.some((h) => h.action === 'note_added')).toBe(true);

      const adminRes = await request(app)
        .post(`/api/tickets/${ticket._id}/notes`)
        .set('Cookie', admin.cookie)
        .send({ note: 'Escalated to hardware vendor.' });

      expect(adminRes.status).toBe(201);
      expect(adminRes.body.notes).toHaveLength(2);
    });

    it('denies non-owner employees and support users with 403', async () => {
      const otherEmp = await request(app)
        .post(`/api/tickets/${ticket._id}/notes`)
        .set('Cookie', employee2.cookie)
        .send({ note: 'Unauthorized note' });
      expect(otherEmp.status).toBe(403);

      const supRes = await request(app)
        .post(`/api/tickets/${ticket._id}/notes`)
        .set('Cookie', support1.cookie)
        .send({ note: 'Unauthorized support note' });
      expect(supRes.status).toBe(403);
    });

    it('rejects empty note with 400', async () => {
      const res = await request(app)
        .post(`/api/tickets/${ticket._id}/notes`)
        .set('Cookie', employee1.cookie)
        .send({ note: '   ' });
      expect(res.status).toBe(400);
    });
  });
});
