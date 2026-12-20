import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Send, UserCheck, RefreshCw } from 'lucide-react';
import { ticketApi, userApi } from '../services/api';
import {
  ALLOWED_TRANSITIONS,
  extractErrorMessage,
  formatDate,
} from '../utils/constants';
import { StatusBadge, PriorityBadge, CategoryBadge } from '../components/Badge';
import AuditTimeline from '../components/AuditTimeline';

export default function TicketDetailPage({
  backTo,
  backLabel = 'Back',
  canAssign = false,
  canTransition = false,
  canAddNote = true,
}) {
  const { id } = useParams();
  const [ticket, setTicket] = useState(null);
  const [supportUsers, setSupportUsers] = useState([]);
  const [selectedSupportId, setSelectedSupportId] = useState('');
  const [noteText, setNoteText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadTicket = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await ticketApi.byId(id);
      setTicket(data);
      const assigneeId = data.assignedTo?._id || data.assignedTo || '';
      setSelectedSupportId(assigneeId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load ticket details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  useEffect(() => {
    if (!canAssign) return;
    userApi
      .list({ role: 'support' })
      .then((data) => setSupportUsers(data.users || []))
      .catch(() => {});
  }, [canAssign]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedSupportId) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await ticketApi.assign(id, selectedSupportId);
      setSuccess('Ticket assignment updated.');
      await loadTicket();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to assign ticket.'));
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (nextStatus) => {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await ticketApi.updateStatus(id, nextStatus);
      setSuccess(`Status moved to ${nextStatus}.`);
      await loadTicket();
    } catch (err) {
      setError(extractErrorMessage(err, 'Status transition failed.'));
      await loadTicket();
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await ticketApi.addNote(id, noteText.trim());
      setNoteText('');
      setSuccess('Note added to ticket.');
      await loadTicket();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add note.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-12 text-center shadow-xs">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-indigo-200 border-t-indigo-600" />
        <p className="mt-3 text-sm text-slate-500">Loading ticket...</p>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="space-y-4">
        <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700">
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error || 'Ticket not found.'}
        </div>
      </div>
    );
  }

  const nextStatuses = ALLOWED_TRANSITIONS[ticket.status] || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
        <span className="font-mono text-sm font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
          {ticket.ticketId}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <CategoryBadge category={ticket.category} />
            </div>
            <h1 className="text-xl font-bold text-slate-900">{ticket.title}</h1>
            <p className="mt-3 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {ticket.description}
            </p>
          </div>

          {/* Notes */}
          <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Resolution Notes ({ticket.notes?.length || 0})
            </h2>

            {ticket.notes?.length > 0 ? (
              <div className="space-y-3">
                {ticket.notes.map((n, idx) => (
                  <div
                    key={n._id || idx}
                    className="rounded-lg bg-slate-50 border border-slate-100 p-3.5"
                  >
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">{n.text}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {n.author?.email || 'User'} · {formatDate(n.timestamp)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No notes added yet.</p>
            )}

            {canAddNote && (
              <form onSubmit={handleAddNote} className="space-y-3 pt-2 border-t border-slate-100">
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Write an update or resolution note..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy || !noteText.trim()}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    Add Note
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Audit Timeline */}
          <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900 mb-5">Audit History</h2>
            <AuditTimeline history={ticket.history} />
          </div>
        </div>

        {/* Sidebar controls */}
        <div className="space-y-6">
          <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-3 text-sm">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              Ticket Details
            </h2>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Requester</span>
              <span className="font-medium text-slate-900 text-right break-all">
                {ticket.createdBy?.email || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Assigned To</span>
              <span className="font-medium text-slate-900 text-right break-all">
                {ticket.assignedTo?.email || <span className="text-slate-400 italic">Unassigned</span>}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Created</span>
              <span className="text-slate-700 text-right">{formatDate(ticket.createdAt)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Updated</span>
              <span className="text-slate-700 text-right">{formatDate(ticket.updatedAt)}</span>
            </div>
          </div>

          {canTransition && (
            <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <RefreshCw className="h-4 w-4 text-indigo-600" />
                Status Workflow
              </div>
              <p className="text-xs text-slate-500">
                Allowed flow: Open → In Progress → Resolved → Closed
              </p>
              {nextStatuses.length > 0 ? (
                <div className="space-y-2">
                  {nextStatuses.map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={busy}
                      onClick={() => handleTransition(status)}
                      className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      Mark as {status}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">
                  This ticket is closed. No further transitions are permitted.
                </p>
              )}
            </div>
          )}

          {canAssign && (
            <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                Assign Support Agent
              </div>
              <form onSubmit={handleAssign} className="space-y-3">
                <select
                  value={selectedSupportId}
                  onChange={(e) => setSelectedSupportId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Select support agent...</option>
                  {supportUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name ? `${u.name} (${u.email})` : u.email}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busy || !selectedSupportId}
                  className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  Save Assignment
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
