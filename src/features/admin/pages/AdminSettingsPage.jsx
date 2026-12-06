import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { AdminPageHeader } from '@/features/admin/components/AdminPrimitives';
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
        description="Admin access control, internal accounts, notifications, and platform configuration."
      />

      <AdminAccessControl />
      <InternalTesterSettings />

      <section className="rounded-xl border border-border/60 bg-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <Shield className="w-4 h-4 text-primary mt-0.5 shrink-0" />
          <div>
            <h2 className="text-sm font-bold">Internal accounts</h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-xl">
              Exclude team and QA emails, domains, or Account IDs from visitors, signups, folders, listings, and analytics.
            </p>
          </div>
        </div>
        <Link
          to="/admin/settings/internal"
          className="h-9 inline-flex items-center justify-center px-4 rounded-lg bg-primary text-white text-xs font-semibold shrink-0"
        >
          Manage internal accounts
        </Link>
      </section>

      <div className="grid md:grid-cols-2 gap-3">
        {SECTIONS.map((section) => (
          <section key={section.title} className="rounded-xl border border-border/60 bg-card p-4">
            <h2 className="text-sm font-bold mb-3">{section.title}</h2>
            <ul className="space-y-2">
              {section.items.map((item) => (
                <li key={item} className="text-sm text-muted-foreground rounded-lg border border-border/40 px-3 py-2 bg-secondary/20">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}