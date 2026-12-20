import { useCallback, useEffect, useState } from 'react';
import { ticketApi } from '../services/api';
import { extractErrorMessage } from '../utils/constants';
import TicketFilters from '../components/TicketFilters';
import TicketTable from '../components/TicketTable';
import Pagination from '../components/Pagination';

const PAGE_LIMIT = 10;
const EMPTY_FILTERS = { q: '', category: '', priority: '', status: '' };

export default function SupportTickets() {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: PAGE_LIMIT, skip };
      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.category) params.category = filters.category;
      if (filters.priority) params.priority = filters.priority;
      if (filters.status) params.status = filters.status;

      const data = await ticketApi.support(params);
      setTickets(data.tickets);
      setTotal(data.total);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load assigned tickets.'));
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
        <h1 className="text-2xl font-bold text-slate-900">Assigned Tickets</h1>
        <p className="text-sm text-slate-500 mt-1">
          Work through tickets assigned to you and update statuses through the workflow.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <TicketFilters filters={filters} onChange={handleFilterChange} onReset={handleReset} />

      <TicketTable
        tickets={tickets}
        detailBasePath="/support/tickets"
        loading={loading}
        showCreator
        emptyMessage="No assigned tickets match your current filters."
      />

      <Pagination total={total} limit={PAGE_LIMIT} skip={skip} onPageChange={setSkip} />
    </div>
  );
}
