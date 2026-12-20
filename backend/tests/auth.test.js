const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');

function parseCookies(setCookieHeader = []) {
  const cookies = {};
  for (const cookieStr of setCookieHeader) {
    const [pair] = cookieStr.split(';');
    const idx = pair.indexOf('=');
    if (idx > -1) {
      cookies[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
    }
  }
  return cookies;
}

describe('Authentication & User Info API', () => {
  describe('POST /api/auth/register', () => {
    it('registers a new employee, hashes password with cost 12, sets cookies & headers', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'Alice@Example.com', password: 'StrongPassword123!', name: 'Alice' });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.accessToken).toBe(res.body.token);
      expect(res.body.refreshToken).toBeTruthy();
      expect(res.body.user).toEqual(
        expect.objectContaining({
          email: 'alice@example.com',
          role: 'employee',
          name: 'Alice',
        })
      );
      expect(res.body.user.passwordHash).toBeUndefined();

      // Verify cookies
      const setCookie = res.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      const cookies = parseCookies(setCookie);
      expect(cookies.accessToken).toBe(res.body.accessToken);
      expect(cookies.refreshToken).toBe(res.body.refreshToken);
      expect(setCookie.some((c) => c.startsWith('accessToken=') && c.includes('HttpOnly'))).toBe(true);
      expect(setCookie.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);

      // Verify response headers
      expect(res.headers.authorization).toBe(`Bearer ${res.body.accessToken}`);
      expect(res.headers['x-access-token']).toBe(res.body.accessToken);
      expect(res.headers['x-refresh-token']).toBe(res.body.refreshToken);

      // Verify JWT claims and expiry
      const decoded = jwt.verify(res.body.accessToken, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
      });
      expect(decoded.email).toBe('alice@example.com');
      expect(decoded.role).toBe('employee');
      expect(decoded.exp - decoded.iat).toBe(15 * 60);

      // Verify password hashed with bcrypt cost 12, never plaintext
      const dbUser = await User.findOne({ email: 'alice@example.com' });
      expect(dbUser).toBeTruthy();
      expect(dbUser.passwordHash).not.toBe('StrongPassword123!');
      expect(dbUser.passwordHash).toMatch(/^\$2[aby]\$12\$/);
      expect(await bcrypt.compare('StrongPassword123!', dbUser.passwordHash)).toBe(true);
    });

    it('rejects duplicate email with 409', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ email: 'dup@example.com', password: 'Password123!' });

      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'DUP@example.com', password: 'Password456!' });

      expect(res.status).toBe(409);
    });

    it('rejects missing fields with 400', async () => {
      const res1 = await request(app).post('/api/auth/register').send({ email: 'a@b.com' });
      expect(res1.status).toBe(400);

      const res2 = await request(app).post('/api/auth/register').send({ password: 'Password123!' });
      expect(res2.status).toBe(400);
    });

    it('rejects invalid email format with 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'not-an-email', password: 'Password123!' });

      expect(res.status).toBe(400);
    });

    it('rejects non-employee role registration attempts with 400', async () => {
      const resAdmin = await request(app)
        .post('/api/auth/register')
        .send({ email: 'hacker@example.com', password: 'Password123!', role: 'admin' });
      expect(resAdmin.status).toBe(400);

      const resSupport = await request(app)
        .post('/api/auth/register')
        .send({ email: 'hacker2@example.com', password: 'Password123!', role: 'support' });
      expect(resSupport.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const passwordHash = bcrypt.hashSync('ValidPass123!', 12);
      await User.create({
        email: 'employee@example.com',
        passwordHash,
        role: 'employee',
        name: 'Test Employee',
      });
    });

    it('logs in with valid credentials and sets cookies and headers', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'employee@example.com', password: 'ValidPass123!' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
      expect(res.body.refreshToken).toBeTruthy();
      expect(res.body.user.email).toBe('employee@example.com');
      expect(res.body.user.role).toBe('employee');
      expect(res.headers.authorization).toBe(`Bearer ${res.body.token}`);

      const cookies = parseCookies(res.headers['set-cookie']);
      expect(cookies.accessToken).toBe(res.body.token);
      expect(cookies.refreshToken).toBe(res.body.refreshToken);
    });

    it('returns 401 for wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'employee@example.com', password: 'WrongPassword!' });

      expect(res.status).toBe(401);
    });

    it('returns 401 for unknown email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'missing@example.com', password: 'ValidPass123!' });

      expect(res.status).toBe(401);
    });

    it('returns 400 for missing credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: 'employee@example.com' });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears accessToken and refreshToken cookies and returns 204', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(204);
      const setCookie = res.headers['set-cookie'] || [];
      expect(setCookie.some((c) => c.startsWith('accessToken=;') && c.includes('Max-Age=0'))).toBe(true);
      expect(setCookie.some((c) => c.startsWith('refreshToken=;') && c.includes('Max-Age=0'))).toBe(true);
    });
  });

  describe('GET /api/users/me', () => {
    it('returns authenticated user profile when valid accessToken cookie is sent', async () => {
      const regRes = await request(app)
        .post('/api/auth/register')
        .send({ email: 'me@example.com', password: 'Password123!', name: 'Me User' });

      const cookie = regRes.headers['set-cookie'];
      const res = await request(app).get('/api/users/me').set('Cookie', cookie);

      expect(res.status).toBe(200);
      expect(res.body.email).toBe('me@example.com');
      expect(res.body.role).toBe('employee');
      expect(res.body.name).toBe('Me User');
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('returns 401 when token is missing', async () => {
      const res = await request(app).get('/api/users/me');
      expect(res.status).toBe(401);
    });

    it('returns 401 when token is invalid', async () => {
      const res = await request(app)
        .get('/api/users/me')
        .set('Cookie', ['accessToken=invalid.token.value']);
      expect(res.status).toBe(401);
    });
  });
});
