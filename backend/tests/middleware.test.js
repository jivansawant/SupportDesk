const jwt = require('jsonwebtoken');
const authVerify = require('../src/middleware/authMiddleware');
const requireRole = require('../src/middleware/roleMiddleware');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Auth & Role Middleware Unit Tests', () => {
  it('authVerify attaches clean req.user from accessToken cookie', () => {
    const token = jwt.sign(
      { id: 'u123', email: 'u@test.com', role: 'employee' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '15m' }
    );
    const req = { cookies: { accessToken: token }, headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    authVerify(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toEqual({ id: 'u123', email: 'u@test.com', role: 'employee' });
  });

  it('authVerify returns 401 when token is missing', () => {
    const req = { cookies: {}, headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    authVerify(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('authVerify returns 401 when signature is invalid', () => {
    const token = jwt.sign({ id: 'u1', email: 'u@test.com', role: 'admin' }, 'wrong-secret', {
      algorithm: 'HS256',
    });
    const req = { cookies: { accessToken: token }, headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    authVerify(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('requireRole allows matching role and denies others with 403', () => {
    const middleware = requireRole('admin');
    const next = jest.fn();
    const res = createMockRes();

    middleware({ user: { id: '1', role: 'employee' } }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);

    middleware({ user: { id: '2', role: 'admin' } }, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('requireRole returns 401 when req.user is absent', () => {
    const middleware = requireRole('admin');
    const res = createMockRes();
    const next = jest.fn();

    middleware({}, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
