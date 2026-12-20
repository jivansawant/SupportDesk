import { useCallback, useEffect, useState } from 'react';
import { ticketApi, userApi } from '../services/api';
import { extractErrorMessage } from '../utils/constants';
import TicketFilters from '../components/TicketFilters';
import TicketTable from '../components/TicketTable';
import Pagination from '../components/Pagination';

const PAGE_LIMIT = 10;
const EMPTY_FILTERS = { q: '', category: '', priority: '', status: '', assignedTo: '' };

export default function AdminTickets() {
  const [tickets, setTickets] = useState([]);
  const [supportUsers, setSupportUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    userApi
      .list({ role: 'support' })
      .then((data) => setSupportUsers(data.users || []))
      .catch(() => {});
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
      if (filters.assignedTo) params.assignedTo = filters.assignedTo;

      const data = await ticketApi.all(params);
      setTickets(data.tickets);
      setTotal(data.total);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load tickets.'));
    } finally {
      setLoading(false);
    }
  }, [filters, skip]);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">All Tickets</h1>
        <p className="text-sm text-slate-500 mt-1">
          Filter, inspect, assign support staff, and transition ticket statuses.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <TicketFilters
        filters={filters}
        onChange={handleFilterChange}
        onReset={handleReset}
        supportUsers={supportUsers}
      />

      <TicketTable
        tickets={tickets}
        detailBasePath="/admin/tickets"
        loading={loading}
        showCreator
        showAssignee
        emptyMessage="No tickets match your filters."
      />

      <Pagination total={total} limit={PAGE_LIMIT} skip={skip} onPageChange={setSkip} />
    </div>
  );
}
