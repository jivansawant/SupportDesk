import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  CircleDot,
  Clock,
  CheckCircle2,
  Archive,
  AlertOctagon,
  ArrowRight,
} from 'lucide-react';
import { ticketApi } from '../services/api';
import { extractErrorMessage } from '../utils/constants';
import StatCard from '../components/StatCard';
import DistributionBars from '../components/DistributionBars';
import TicketTable from '../components/TicketTable';

export default function SupportDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await ticketApi.stats();
        if (active) setStats(data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load your workload metrics.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Support Workload</h1>
          <p className="text-sm text-slate-500 mt-1">
            Summary of tickets currently assigned to your queue.
          </p>
        </div>
        <Link
          to="/support/tickets"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-xs transition-colors"
        >
          Open Assigned Queue
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard label="Assigned" value={stats?.total} icon={Ticket} tone="indigo" />
        <StatCard label="Open" value={stats?.open} icon={CircleDot} tone="blue" />
        <StatCard label="In Progress" value={stats?.inProgress} icon={Clock} tone="amber" />
        <StatCard label="Resolved" value={stats?.resolved} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Closed" value={stats?.closed} icon={Archive} tone="slate" />
        <StatCard label="Critical" value={stats?.critical} icon={AlertOctagon} tone="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <DistributionBars title="My Queue by Status" data={stats?.byStatus} total={stats?.total || 0} />
        <DistributionBars title="My Queue by Priority" data={stats?.byPriority} total={stats?.total || 0} />
        <DistributionBars title="My Queue by Category" data={stats?.byCategory} total={stats?.total || 0} />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recently Assigned</h2>
          <Link to="/support/tickets" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            View queue →
          </Link>
        </div>
        <TicketTable
          tickets={stats?.recentTickets || []}
          detailBasePath="/support/tickets"
          loading={loading}
          emptyMessage="No tickets are currently assigned to you."
        />
      </div>
    </div>
  );
}
