import { Link } from 'react-router-dom';
import { ArrowRight, Inbox } from 'lucide-react';
import { StatusBadge, PriorityBadge, CategoryBadge } from './Badge';
import { formatDate } from '../utils/constants';

export default function TicketTable({
  tickets = [],
  detailBasePath,
  loading = false,
  showCreator = false,
  showAssignee = false,
  emptyMessage = 'No tickets match your current view.',
}) {
  if (loading) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-12 text-center shadow-xs">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-indigo-200 border-t-indigo-600" />
        <p className="mt-3 text-sm text-slate-500">Loading tickets...</p>
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-12 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Inbox className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-slate-900">No tickets found</h3>
        <p className="mt-1 text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl bg-white border border-slate-200 shadow-xs">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Ticket</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              {showCreator && <th className="px-4 py-3">Requester</th>}
              {showAssignee && <th className="px-4 py-3">Assignee</th>}
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tickets.map((ticket) => (
              <tr key={ticket._id} className="hover:bg-slate-50/80 transition-colors">
                <td className="px-4 py-3.5 max-w-xs">
                  <div className="font-mono text-xs font-semibold text-indigo-600">
                    {ticket.ticketId}
                  </div>
                  <div className="font-medium text-slate-900 truncate mt-0.5">
                    {ticket.title}
                  </div>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <CategoryBadge category={ticket.category} />
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <PriorityBadge priority={ticket.priority} />
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <StatusBadge status={ticket.status} />
                </td>
                {showCreator && (
                  <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                    {ticket.createdBy?.email || '—'}
                  </td>
                )}
                {showAssignee && (
                  <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                    {ticket.assignedTo?.email ? (
                      <span className="text-slate-700 font-medium">{ticket.assignedTo.email}</span>
                    ) : (
                      <span className="text-slate-400 italic">Unassigned</span>
                    )}
                  </td>
                )}
                <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                  {formatDate(ticket.createdAt)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-right">
                  <Link
                    to={`${detailBasePath}/${ticket._id}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 transition-colors"
                  >
                    View
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
