import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Ticket,
  CircleDot,
  Clock,
  CheckCircle2,
  Archive,
  AlertOctagon,
} from 'lucide-react';
import { ticketApi } from '../services/api';
import { extractErrorMessage } from '../utils/constants';
import StatCard from '../components/StatCard';
import TicketFilters from '../components/TicketFilters';
import TicketTable from '../components/TicketTable';
import Pagination from '../components/Pagination';
import CreateTicketModal from '../components/CreateTicketModal';

const PAGE_LIMIT = 10;
const EMPTY_FILTERS = { q: '', category: '', priority: '', status: '' };

export default function EmployeeDashboard() {
  const [stats, setStats] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const data = await ticketApi.stats();
      setStats(data);
    } catch {
      // non-fatal; list error banner handles auth/network issues
    }
  }, []);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: PAGE_LIMIT, skip };
      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.category) params.category = filters.category;
      if (filters.priority) params.priority = filters.priority;
      if (filters.status) params.status = filters.status;

      const data = await ticketApi.mine(params);
      setTickets(data.tickets);
      setTotal(data.total);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your tickets.'));
    } finally {
      setLoading(false);
    }
  }, [filters, skip]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTickets();
    }, filters.q ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadTickets, filters.q]);

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setSkip(0);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setSkip(0);
  };

  const handleCreated = () => {
    setSkip(0);
    loadStats();
    loadTickets();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Submit IT requests and track progress on your open tickets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Ticket
        </button>
      </div>

      {/* Badge count cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard label="Total" value={stats?.total} icon={Ticket} tone="indigo" />
        <StatCard label="Open" value={stats?.open} icon={CircleDot} tone="blue" />
        <StatCard label="In Progress" value={stats?.inProgress} icon={Clock} tone="amber" />
        <StatCard label="Resolved" value={stats?.resolved} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Closed" value={stats?.closed} icon={Archive} tone="slate" />
        <StatCard label="Critical" value={stats?.critical} icon={AlertOctagon} tone="rose" />
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <TicketFilters filters={filters} onChange={handleFilterChange} onReset={handleReset} />

      <TicketTable
        tickets={tickets}
        detailBasePath="/tickets"
        loading={loading}
        emptyMessage="You have not created any tickets matching these filters yet."
      />

      <Pagination total={total} limit={PAGE_LIMIT} skip={skip} onPageChange={setSkip} />

      <CreateTicketModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}
