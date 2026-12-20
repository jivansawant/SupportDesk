const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');

describe('Phase 3 End-to-End Integration Suite', () => {
  let adminCookie;
  let supportCookie;
  let supportUser;
  let employee2Cookie;

  beforeEach(async () => {
    const adminHash = bcrypt.hashSync('AdminPass123!', 12);
    await User.create({
      email: 'admin@e2e.test',
      passwordHash: adminHash,
      role: 'admin',
      name: 'E2E Admin',
    });

    const supportHash = bcrypt.hashSync('SupportPass123!', 12);
    supportUser = await User.create({
      email: 'support@e2e.test',
      passwordHash: supportHash,
      role: 'support',
      name: 'E2E Support',
    });

    const emp2Hash = bcrypt.hashSync('Emp2Pass123!', 12);
    await User.create({
      email: 'emp2@e2e.test',
      passwordHash: emp2Hash,
      role: 'employee',
      name: 'Other Employee',
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@e2e.test', password: 'AdminPass123!' });
    adminCookie = adminLogin.headers['set-cookie'];

    const supportLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'support@e2e.test', password: 'SupportPass123!' });
    supportCookie = supportLogin.headers['set-cookie'];

    const emp2Login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emp2@e2e.test', password: 'Emp2Pass123!' });
    employee2Cookie = emp2Login.headers['set-cookie'];
  });

  it('runs complete ticket lifecycle: register -> login -> create -> view -> assign -> status (incl. rejected) -> note -> history & stats', async () => {
    // 1. Register employee
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ email: 'alice@e2e.test', password: 'AlicePassword123!', name: 'Alice E2E' });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('employee');

    // 2. Login employee
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@e2e.test', password: 'AlicePassword123!' });
    expect(loginRes.status).toBe(200);
    const aliceCookie = loginRes.headers['set-cookie'];

    // 3. Employee creates 2 tickets (one Critical Network, one Low Software)
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Cookie', aliceCookie)
      .send({
        title: 'VPN drops every 10 minutes',
        description: 'Corporate VPN disconnects repeatedly when working remotely over Wi-Fi.',
        category: 'Network',
        priority: 'Critical',
      });
    expect(createRes.status).toBe(201);
    const ticketId = createRes.body._id;

    await request(app)
      .post('/api/tickets')
      .set('Cookie', aliceCookie)
      .send({
        title: 'Need PDF editor license',
        description: 'Please provision a standard PDF editing license for quarterly reporting.',
        category: 'Software',
        priority: 'Low',
      });

    // 4. Employee views own ticket and filters / paginates own list
    const viewRes = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Cookie', aliceCookie);
    expect(viewRes.status).toBe(200);
    expect(viewRes.body.ticketId).toBe('SD-000001');

    const filterRes = await request(app)
      .get('/api/tickets/mine?q=VPN&category=Network&priority=Critical&status=Open&limit=5&skip=0')
      .set('Cookie', aliceCookie);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.total).toBe(1);
    expect(filterRes.body.tickets[0]._id).toBe(ticketId);

    // Employee badge counts
    const empStats = await request(app)
      .get('/api/tickets/stats')
      .set('Cookie', aliceCookie);
    expect(empStats.status).toBe(200);
    expect(empStats.body.total).toBe(2);
    expect(empStats.body.open).toBe(2);
    expect(empStats.body.critical).toBe(1);

    // 5. Admin lists support users & assigns ticket to support
    const usersRes = await request(app)
      .get('/api/users?role=support')
      .set('Cookie', adminCookie);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.users).toHaveLength(1);
    expect(usersRes.body.users[0].id).toBe(supportUser._id.toString());

    const assignRes = await request(app)
      .post(`/api/tickets/${ticketId}/assign`)
      .set('Cookie', adminCookie)
      .send({ supportUserId: supportUser._id.toString() });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.assignedTo).toBe(supportUser._id.toString());

    // Admin stats reflect global aggregation
    const adminStats = await request(app)
      .get('/api/tickets/stats')
      .set('Cookie', adminCookie);
    expect(adminStats.status).toBe(200);
    expect(adminStats.body.total).toBe(2);
    expect(adminStats.body.byCategory.Network).toBe(1);
    expect(adminStats.body.byCategory.Software).toBe(1);
    expect(adminStats.body.critical).toBe(1);
    expect(adminStats.body.recentTickets).toHaveLength(2);

    // Support sees only their assigned tickets & matching stats
    const supList = await request(app)
      .get('/api/tickets/support?q=VPN')
      .set('Cookie', supportCookie);
    expect(supList.status).toBe(200);
    expect(supList.body.total).toBe(1);
    expect(supList.body.tickets[0]._id).toBe(ticketId);

    const supStats = await request(app)
      .get('/api/tickets/stats')
      .set('Cookie', supportCookie);
    expect(supStats.status).toBe(200);
    expect(supStats.body.total).toBe(1);
    expect(supStats.body.critical).toBe(1);

    // 6. Support attempts illegal transition (Open -> Closed) -> 409 and logged in history
    const badTransition = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Cookie', supportCookie)
      .send({ status: 'Closed' });
    expect(badTransition.status).toBe(409);
    expect(badTransition.body.allowedTransitions).toEqual(['In Progress']);

    // Valid transitions: Open -> In Progress -> Resolved -> Closed
    for (const nextStatus of ['In Progress', 'Resolved', 'Closed']) {
      const stepRes = await request(app)
        .patch(`/api/tickets/${ticketId}/status`)
        .set('Cookie', supportCookie)
        .send({ status: nextStatus });
      expect(stepRes.status).toBe(200);
      expect(stepRes.body.status).toBe(nextStatus);
    }

    // 7. Admin adds resolution note
    const noteRes = await request(app)
      .post(`/api/tickets/${ticketId}/notes`)
      .set('Cookie', adminCookie)
      .send({ note: 'Updated VPN client firmware and verified stable connection.' });
    expect(noteRes.status).toBe(201);

    // 8. Retrieve updated ticket and confirm full audit trail
    const finalRes = await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Cookie', aliceCookie);
    expect(finalRes.status).toBe(200);
    expect(finalRes.body.status).toBe('Closed');
    expect(finalRes.body.notes).toHaveLength(1);

    const actions = finalRes.body.history.map((h) => h.action);
    expect(actions).toEqual([
      'created',
      'assignment',
      'status_transition_rejected',
      'status_change',
      'status_change',
      'status_change',
      'note_added',
    ]);
  });

  it('enforces RBAC failures across admin, support, and employee routes', async () => {
    const empLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emp2@e2e.test', password: 'Emp2Pass123!' });
    const empCookie = empLogin.headers['set-cookie'];

    // Create ticket as employee2
    const ticketRes = await request(app)
      .post('/api/tickets')
      .set('Cookie', empCookie)
      .send({
        title: 'Monitor flickering issue',
        description: 'Secondary monitor keeps flickering when connected over DisplayPort.',
        category: 'Hardware',
        priority: 'Medium',
      });
    const tId = ticketRes.body._id;

    // Employee cannot list all tickets, support tickets, or users
    expect((await request(app).get('/api/tickets').set('Cookie', empCookie)).status).toBe(403);
    expect((await request(app).get('/api/tickets/support').set('Cookie', empCookie)).status).toBe(403);
    expect((await request(app).get('/api/users').set('Cookie', empCookie)).status).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/tickets/${tId}/assign`)
          .set('Cookie', empCookie)
          .send({ supportUserId: supportUser._id.toString() })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/tickets/${tId}/status`)
          .set('Cookie', empCookie)
          .send({ status: 'In Progress' })
      ).status
    ).toBe(403);

    // Support cannot list users, assign tickets, or access unassigned ticket
    expect((await request(app).get('/api/users').set('Cookie', supportCookie)).status).toBe(403);
    expect((await request(app).get(`/api/tickets/${tId}`).set('Cookie', supportCookie)).status).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/tickets/${tId}/assign`)
          .set('Cookie', supportCookie)
          .send({ supportUserId: supportUser._id.toString() })
      ).status
    ).toBe(403);

    // Unauthenticated callers get 401
    expect((await request(app).get('/api/tickets/stats')).status).toBe(401);
    expect((await request(app).get('/api/tickets')).status).toBe(401);
    expect((await request(app).get('/api/users')).status).toBe(401);
  });

  it('supports admin list filtering with assignedTo=unassigned and pagination', async () => {
    await request(app)
      .post('/api/tickets')
      .set('Cookie', employee2Cookie)
      .send({
        title: 'Email bounce back error',
        description: 'Outbound emails to external domains are bouncing with SPF errors.',
        category: 'Email',
        priority: 'High',
      });

    const t2 = await request(app)
      .post('/api/tickets')
      .set('Cookie', employee2Cookie)
      .send({
        title: 'Printer jam on 3rd floor',
        description: 'Main laser printer near conference room keeps jamming every job.',
        category: 'Hardware',
        priority: 'Low',
      });

    await request(app)
      .post(`/api/tickets/${t2.body._id}/assign`)
      .set('Cookie', adminCookie)
      .send({ supportUserId: supportUser._id.toString() });

    const unassignedRes = await request(app)
      .get('/api/tickets?assignedTo=unassigned&limit=10&skip=0')
      .set('Cookie', adminCookie);
    expect(unassignedRes.status).toBe(200);
    expect(unassignedRes.body.total).toBe(1);
    expect(unassignedRes.body.tickets[0].category).toBe('Email');
    expect(unassignedRes.body.tickets[0].createdBy.email).toBe('emp2@e2e.test');

    const assignedRes = await request(app)
      .get(`/api/tickets?assignedTo=${supportUser._id.toString()}`)
      .set('Cookie', adminCookie);
    expect(assignedRes.status).toBe(200);
    expect(assignedRes.body.total).toBe(1);
    expect(assignedRes.body.tickets[0].assignedTo.email).toBe('support@e2e.test');
  });
});
