import {
  PlusCircle,
  UserCheck,
  RefreshCw,
  MessageSquare,
  AlertTriangle,
} from 'lucide-react';
import { formatDate } from '../utils/constants';

const ACTION_META = {
  created: { label: 'Ticket created', icon: PlusCircle, tone: 'bg-indigo-50 text-indigo-600' },
  assignment: { label: 'Assigned', icon: UserCheck, tone: 'bg-sky-50 text-sky-600' },
  status_change: { label: 'Status updated', icon: RefreshCw, tone: 'bg-emerald-50 text-emerald-600' },
  status_transition_rejected: {
    label: 'Transition rejected',
    icon: AlertTriangle,
    tone: 'bg-rose-50 text-rose-600',
  },
  note_added: { label: 'Note added', icon: MessageSquare, tone: 'bg-amber-50 text-amber-600' },
};

export default function AuditTimeline({ history = [] }) {
  if (history.length === 0) {
    return <p className="text-sm text-slate-500">No history events recorded yet.</p>;
  }

  return (
    <ol className="relative space-y-5 border-l border-slate-200 ml-3 pl-6">
      {history.map((item, idx) => {
        const meta = ACTION_META[item.action] || ACTION_META.status_change;
        const Icon = meta.icon;
        const actorLabel =
          typeof item.actor === 'object' && item.actor !== null
            ? item.actor.email || item.actor.name
            : null;

        return (
          <li key={item._id || idx} className="relative">
            <span
              className={`absolute -left-[35px] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-white ${meta.tone}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">{meta.label}</span>
              <span className="text-xs text-slate-400">{formatDate(item.timestamp)}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600 break-words">{item.detail}</p>
            {actorLabel && (
              <p className="mt-0.5 text-xs text-slate-400">by {actorLabel}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
