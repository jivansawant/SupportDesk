import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Headset, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole, extractErrorMessage } from '../utils/constants';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(form);
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-8 shadow-sm">
        <div className="flex items-center gap-2.5 mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Headset className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900 leading-tight">SupportDesk</h1>
            <p className="text-xs text-slate-500">Internal IT Ticketing Portal</p>
          </div>
        </div>

        <h2 className="text-lg font-semibold text-slate-900">Sign in to your account</h2>
        <p className="mt-1 text-sm text-slate-500">
          Track requests, manage queues, and resolve incidents.
        </p>

        {error && (
          <div className="mt-4 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          New employee?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Create an account
          </Link>
        </p>

        <div className="mt-6 rounded-lg bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600 space-y-2">
          <p className="font-semibold text-slate-700">
            Seeded local accounts <span className="font-normal text-slate-400">(click to fill)</span>
          </p>
          <div className="space-y-1.5">
            {[
              { role: 'Admin', email: 'admin@supportdesk.test', password: 'AdminPassword123!' },
              { role: 'Support', email: 'support@supportdesk.test', password: 'SupportPassword123!' },
              { role: 'Employee', email: 'employee@supportdesk.test', password: 'EmployeePassword123!' },
            ].map((acct) => (
              <button
                key={acct.email}
                type="button"
                onClick={() => {
                  setForm({ email: acct.email, password: acct.password });
                  setError('');
                }}
                className="w-full text-left rounded-md px-2 py-1.5 hover:bg-white hover:shadow-xs border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
              >
                <span className="font-semibold text-slate-800">{acct.role}:</span>{' '}
                <span className="font-mono text-slate-600">{acct.email}</span>
                <span className="text-slate-400"> / </span>
                <span className="font-mono text-slate-600">{acct.password}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
