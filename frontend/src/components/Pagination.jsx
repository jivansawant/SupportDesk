import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ total = 0, limit = 10, skip = 0, onPageChange }) {
  const currentPage = Math.floor(skip / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const from = total === 0 ? 0 : skip + 1;
  const to = Math.min(total, skip + limit);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 px-4 py-3 text-sm shadow-xs">
      <p className="text-slate-500">
        Showing <span className="font-medium text-slate-900">{from}</span>–
        <span className="font-medium text-slate-900">{to}</span> of{' '}
        <span className="font-medium text-slate-900">{total}</span> tickets
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={skip === 0}
          onClick={() => onPageChange(Math.max(0, skip - limit))}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev
        </button>

        <span className="px-2 text-xs font-medium text-slate-600 tabular-nums">
          Page {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={skip + limit >= total}
          onClick={() => onPageChange(skip + limit)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
