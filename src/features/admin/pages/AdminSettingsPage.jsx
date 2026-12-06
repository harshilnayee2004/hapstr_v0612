import { Link } from 'react-router-dom';
import { ChevronRight, ShieldOff } from 'lucide-react';
import { AdminPageHeader, AdminSection } from '@/features/admin/components/AdminPrimitives';
import AdminAccessControl from '@/features/admin/components/AdminAccessControl';
import InternalTesterSettings from '@/features/admin/components/InternalTesterSettings';

const SECTIONS = [
  {
    title: 'Communications',
    items: ['Email templates', 'Push notifications'],
  },
  {
    title: 'Global configuration',
    items: ['AI model settings', 'API keys', 'Webhook settings'],
  },
];

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Settings"
        description="Who can use the admin panel, which accounts count as internal, and platform configuration."
      />

      <AdminAccessControl />

      {/* Daisy: internal accounts is a link row, not a second primary button competing with "Send invite". */}
      <Link
        to="/admin/settings/internal"
        className="adm-reveal adm-press group flex items-center gap-4 rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 hover:border-[#CBD5E1] hover:bg-[#F8FAFC] sm:p-6"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-ds-surface-2 text-ds-text-1">
          <ShieldOff className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold leading-6 text-ds-text-1">Internal accounts</span>
          <span className="mt-1 block max-w-xl text-[14px] leading-5 text-ds-text-2">
            Exclude team and QA emails, domains or account IDs from visitors, signups, folders, listings and analytics.
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-ds-text-3 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
      </Link>

      <InternalTesterSettings />

      {/* Daisy: these were grey rows that looked clickable but did nothing. Now honestly labelled. */}
      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map((section) => (
          <AdminSection
            key={section.title}
            title={section.title}
            actions={<span className="rounded-full bg-ds-surface-2 px-2 py-1 text-[12px] font-semibold text-ds-text-2">Coming soon</span>}
          >
            <ul className="divide-y divide-ds-divider">
              {section.items.map((item) => (
                <li key={item} className="py-3 text-[14px] text-ds-text-2 first:pt-0 last:pb-0">
                  {item}
                </li>
              ))}
            </ul>
          </AdminSection>
        ))}
      </div>
    </div>
  );
}
