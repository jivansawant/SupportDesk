import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Headset,
  LayoutDashboard,
  Ticket,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Wrench,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole } from '../utils/constants';

const NAV_BY_ROLE = {
  employee: [
    { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard, end: true },
  ],
  support: [
    { to: '/support', label: 'Workload Overview', icon: LayoutDashboard, end: true },
    { to: '/support/tickets', label: 'Assigned Tickets', icon: Ticket },
  ],
  admin: [
    { to: '/admin', label: 'Overview & Stats', icon: LayoutDashboard, end: true },
    { to: '/admin/tickets', label: 'All Tickets', icon: Ticket },
  ],
};

const ROLE_META = {
  admin: { label: 'Administrator', badge: 'bg-purple-100 text-purple-700', icon: ShieldCheck },
  support: { label: 'Support Agent', badge: 'bg-sky-100 text-sky-700', icon: Wrench },
  employee: { label: 'Employee', badge: 'bg-emerald-100 text-emerald-700', icon: UserCircle2 },
};

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];
  const roleMeta = ROLE_META[user?.role] || ROLE_META.employee;
  const RoleIcon = roleMeta.icon;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-200">
        <Link
          to={getDefaultRouteForRole(user?.role)}
          className="flex items-center gap-2.5 text-slate-900 font-semibold tracking-tight"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <Headset className="h-5 w-5" />
          </span>
          <span className="text-lg">SupportDesk</span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
          <p className="text-sm font-medium text-slate-900 truncate">
            {user?.name || user?.email}
          </p>
          <p className="text-xs text-slate-500 truncate mt-0.5">{user?.email}</p>
          <span
            className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${roleMeta.badge}`}
          >
            <RoleIcon className="h-3.5 w-3.5" />
            {roleMeta.label}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-red-600 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 backdrop-blur px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              Internal IT Service Desk
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Signed in as <strong className="text-slate-800">{user?.email}</strong>
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
