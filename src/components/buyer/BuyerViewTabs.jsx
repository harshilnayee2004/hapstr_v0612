import { useEffect, useState } from 'react';
import { User, Users } from 'lucide-react';

const VIEW_TABS = [
  {
    id: 'individual',
    label: 'Individual',
    shortLabel: 'Individual',
    description: 'One buyer at a time',
    icon: User,
  },
  {
    id: 'family',
    label: 'Groups',
    shortLabel: 'Groups',
    description: 'Families & collaborators',
    icon: Users,
  },
];

const DISCOVERED_KEY = 'hapstr-buyer-view-tabs-discovered';

function loadDiscovered() {
  try {
    return localStorage.getItem(DISCOVERED_KEY) === '1';
  } catch {
    return false;
  }
}

function markDiscovered() {
  try {
    localStorage.setItem(DISCOVERED_KEY, '1');
  } catch {
    // private mode / quota
  }
}

export default function BuyerViewTabs({ value, onChange }) {
  const [discovered, setDiscovered] = useState(false);

  useEffect(() => {
    setDiscovered(loadDiscovered());
  }, []);

  const handleSelect = (tabId) => {
    if (tabId !== value && !discovered) {
      markDiscovered();
      setDiscovered(true);
    }
    onChange(tabId);
  };

  return (
    <div
      className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-black/[0.06] bg-slate-100/80 p-1 sm:max-w-md"
      role="tablist"
      aria-label="Buyer view"
    >
      {VIEW_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = value === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => handleSelect(tab.id)}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
              active
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold leading-none">
                {tab.shortLabel}
              </span>
              <span
                className={`mt-1 hidden truncate text-[11px] leading-none sm:block ${
                  active ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {tab.description}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
