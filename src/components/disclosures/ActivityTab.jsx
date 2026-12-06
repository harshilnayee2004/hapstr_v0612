import { useMemo, useState } from 'react';
import { formatEventTime, groupActivity } from '@/lib/disclosureFormat';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'views', label: 'Views' },
  { key: 'downloads', label: 'Downloads' },
  { key: 'inspections', label: 'Inspection reports' },
];

const DOT = {
  views: 'bg-sky-400',
  downloads: 'bg-violet-400',
  inspections: 'bg-emerald-500',
};

const EMPTY_LABEL = {
  views: 'views',
  downloads: 'downloads',
  inspections: 'inspection reports shared',
};

const PAGE_SIZE = 25;

export default function ActivityTab({ events, documents }) {
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const documentsById = useMemo(
    () => Object.fromEntries(documents.map((doc) => [doc.id, doc])),
    [documents],
  );

  const rows = useMemo(
    () => groupActivity(events, documentsById).filter((row) => filter === 'all' || row.kind === filter),
    [events, documentsById, filter],
  );

  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter activity">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setFilter(item.key);
              setLimit(PAGE_SIZE);
            }}
            aria-pressed={filter === item.key}
            className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
              filter === item.key
                ? 'border-[#3B9BE8] bg-[#3B9BE8] text-white'
                : 'border-[#D7DEE7] bg-white text-slate-600 hover:bg-[#F1F5F9]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-[#C8D2DE] bg-[#F8FAFC] px-4 py-8 text-center text-[13px] text-slate-500">
          {filter === 'all'
            ? 'Nothing here yet. Activity shows up as buyers open and download documents.'
            : `No ${EMPTY_LABEL[filter]} yet.`}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[#EAEFF5] overflow-hidden rounded-2xl border border-[#D7DEE7] bg-white">
          {rows.slice(0, limit).map((row, index) => (
            <li key={`${row.at}-${index}`} className="flex items-center gap-3 px-4 py-3">
              <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[row.kind] || DOT.views}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-slate-800">{row.text}</p>
                {row.detail ? <p className="mt-0.5 truncate text-[12px] text-slate-500">{row.detail}</p> : null}
              </div>
              <time className="shrink-0 text-[12px] tabular-nums text-slate-500" dateTime={row.at}>
                {formatEventTime(row.at)}
              </time>
            </li>
          ))}
        </ul>
      )}

      {rows.length > limit ? (
        <button
          type="button"
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
          className="mt-3 text-[13px] font-semibold text-slate-700 underline"
        >
          Show more ({rows.length - limit} older)
        </button>
      ) : null}
    </div>
  );
}
