import { ChevronDown, Files, FileCheck2, Activity, LayoutDashboard, Megaphone, MessageSquare, Users } from 'lucide-react';

const DASHBOARD_ITEMS = [
  { key: 'feed', label: 'Listing feed', icon: Activity },
  { key: 'disclosures', label: 'Disclosure package', icon: FileCheck2 },
  { key: 'documents', label: 'Documents', icon: Files },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
];

/**
 * Dashboard frame for the disclosure screens: left sidebar with the listing
 * navigation and recent listings, and the page content on the right.
 * Sidebar hides below the md breakpoint so the content stays full width on phones.
 */
export default function DisclosureShell({ current = 'disclosures', currentListing, recentListings = [], children }) {
  return (
    <div className="flex min-h-[calc(100vh-57px)] bg-[#F4F6FA]">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#D7DEE7] bg-white md:flex">
        <nav aria-label="Dashboard" className="flex-1 space-y-6 overflow-y-auto px-3 py-5 text-[13px]">
          <div>
            <p className="flex items-center justify-between px-2 pb-2 font-semibold text-slate-900">
              <span className="inline-flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4 text-slate-500" />
                Dashboard
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </p>

            {currentListing ? (
              <div className="ml-2 border-l border-[#EAEFF5] pl-3">
                <ListingRow listing={currentListing} />
                <ul className="mt-1 space-y-0.5">
                  {DASHBOARD_ITEMS.map((item) => {
                    const active = item.key === current;
                    const Icon = item.icon;
                    return (
                      <li key={item.key}>
                        <span
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${
                            active ? 'bg-sky-50 font-semibold text-[#2B7FC4]' : 'text-slate-600'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          {item.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>

          {recentListings.length > 0 ? (
            <div>
              <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Recent listings
              </p>
              <ul className="space-y-1">
                {recentListings.map((listing) => (
                  <li key={listing.id}>
                    <ListingRow listing={listing} muted />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="space-y-1">
            <span className="flex items-center justify-between rounded-lg px-2 py-1.5 text-slate-500">
              <span className="inline-flex items-center gap-2">
                <Megaphone className="h-4 w-4" />
                Listing Studio
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Soon
              </span>
            </span>
            <span className="flex items-center justify-between rounded-lg px-2 py-1.5 text-slate-600">
              <span className="inline-flex items-center gap-2">
                <Users className="h-4 w-4" />
                For buyers
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </span>
          </div>
        </nav>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function ListingRow({ listing, muted = false }) {
  return (
    <div className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${muted ? '' : 'bg-slate-50'}`}>
      {listing.photoUrl ? (
        <img
          src={listing.photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-8 w-8 shrink-0 rounded-md border border-[#D7DEE7] object-cover"
        />
      ) : (
        <span className="h-8 w-8 shrink-0 rounded-md border border-[#D7DEE7] bg-[#EEF2F7]" />
      )}
      <span className="min-w-0">
        <span className="block truncate font-medium text-slate-800">{listing.title}</span>
        <span className="block text-[11px] font-medium text-emerald-700">Open</span>
      </span>
    </div>
  );
}
