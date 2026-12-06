import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useAdminDashboardMode, useAdminUser } from '@/features/admin/hooks/useAdminData';
import {
  AdminBreadcrumbLink,
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/features/admin/components/AdminPrimitives';

function productionSections(user) {
  const clean = (v) => (v && v !== 'undefined' && !/^[-—\s]+$/.test(String(v)) ? v : '');
  const signupGeo = [user.signupCountry, user.signupState].map(clean).filter(Boolean).join(', ') || clean(user.country) || '';
  const signupSource = user.signupTrafficSource && user.signupTrafficSource !== '—'
    ? user.signupTrafficSource
    : 'Not captured';
  const signupReferrer = user.signupReferrer || 'Not captured';

  return [
    {
      title: 'Signup geography',
      body: signupGeo ? `${signupGeo} — inferred from visitor timezone/locale or IP at registration.` : 'Not captured',
    },
    {
      title: 'Signup traffic source',
      body: `${signupSource}${signupReferrer && signupReferrer !== 'Not captured' ? ` · referrer: ${signupReferrer}` : ''}`,
    },
    { title: 'Timeline', body: 'Live timeline events will appear here as this account uses HapSTR.' },
    { title: 'Activity logs', body: 'No detailed activity stream wired yet for production profiles.' },
    { title: 'Login history', body: 'Login history unavailable until auth audit events are connected.' },
    { title: 'Devices', body: 'Device inventory unavailable until session telemetry is connected.' },
    {
      title: 'Properties / AI usage',
      body: `${user.workspaceCount || 0} workspace touchpoints · ${user.aiUsage || 0} AI chat signals on record.`,
    },
    { title: 'Workspaces', body: 'Workspace membership will list here once collaboration events are linked to this user.' },
    { title: 'Shared links', body: 'Share tokens for this user will appear when listing-share events are available.' },
    { title: 'Subscription', body: 'No billing record yet.' },
  ];
}

export default function AdminUserProfilePage() {
  const { id } = useParams();
  const { data: user, isLoading } = useAdminUser(id);
  const { isProduction } = useAdminDashboardMode();

  if (isLoading) {
    return <div className="h-40 rounded-xl bg-card border border-border/50 animate-pulse" />;
  }

  if (!user) {
    return (
      <AdminEmptyState
        title="User not found"
        description={isProduction ? 'This profile is not in the live user directory.' : 'This profile is not in the demo dataset.'}
      />
    );
  }

  const sections = productionSections(user);

  return (
    <div>
      <div className="mb-4">
        <AdminBreadcrumbLink to="/admin/users">← Users</AdminBreadcrumbLink>
      </div>
      <AdminPageHeader
        title={user.name}
        description={[user.email, user.role, user.country]
          .filter((v) => v && v !== 'undefined' && !/^[-—\s]+$/.test(String(v)))
          .join(' · ')}
        actions={<AdminStatusBadge status={user.status} />}
      />

      <div className="grid md:grid-cols-3 gap-3 mb-5">
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Company</p>
          <p className="text-sm font-semibold mt-1">{user.company}</p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Workspaces</p>
          <p className="text-sm font-semibold mt-1">{user.workspaceCount}</p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Signup</p>
          <p className="text-sm font-semibold mt-1">
            {user.signupDate ? format(new Date(user.signupDate), 'MMM d, yyyy') : '—'}
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {sections.map((section) => (
          <section key={section.title} className="rounded-xl border border-border/60 bg-card p-4">
            <h2 className="text-sm font-bold mb-2">{section.title}</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{section.body}</p>
          </section>
        ))}
      </div>

      <div className="mt-5">
        <Link to="/admin/users" className="text-sm text-primary hover:underline">Back to users</Link>
      </div>
    </div>
  );
}