import { useMemo } from 'react';
import { BarChart3, Box, Camera, LayoutDashboard, MessageSquare, Users } from 'lucide-react';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import { BuyerIntelligenceView } from '@/pages/BuyerIntelligence';
import { DEMO_INVITES, DEMO_LEADS, DEMO_SHOWCASES } from '@/data/demoBuyerIntelligence';
import { expandBuyerLeadsForDisplay } from '@/lib/buyerLeads';

const NAV = [
  { key: 'home', label: 'Home', icon: LayoutDashboard },
  { key: 'listings', label: 'My Listings', icon: Box },
  { key: 'open-houses', label: 'Open Houses', icon: Camera },
  { key: 'buyers', label: 'My Buyers', icon: Users },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
];

/**
 * Public sample of the realtor "Buyers" screen. No login, no backend.
 * Uses the same view as the signed-in page, fed with sample data, inside
 * the same sidebar frame as the disclosure sample.
 */
export default function DemoBuyers() {
  const leads = useMemo(() => expandBuyerLeadsForDisplay(DEMO_LEADS, DEMO_INVITES), []);

  return (
    <div className="min-h-screen bg-[#F4F6FA]">
      <div className="border-b border-[#D7DEE7] bg-white">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <HapstrLogo height={22} variant="ink" to={HAPSTR_HOME_PATH} />
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            Sample workspace
          </span>
        </div>
      </div>

      <div className="flex min-h-[calc(100vh-57px)]">
        <aside className="hidden w-60 shrink-0 border-r border-[#D7DEE7] bg-white md:block">
          <nav aria-label="Main" className="space-y-0.5 px-3 py-5 text-[13px]">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = item.key === 'buyers';
              return (
                <span
                  key={item.key}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${
                    active ? 'bg-sky-50 font-semibold text-[#2B7FC4]' : 'text-slate-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <BuyerIntelligenceView
            leads={leads}
            isDemo
            showcases={DEMO_SHOWCASES}
            workspaceInvites={DEMO_INVITES}
          />
        </div>
      </div>
    </div>
  );
}
