import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { UserX } from 'lucide-react';
import { useAdminDashboardMode, useAdminUser } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSection,
  AdminSkeletonCards,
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
  const { data: user, isLoading, isError, refetch } = useAdminUser(id);
  const { isProduction } = useAdminDashboardMode();
  const back = { to: '/admin/users', label: 'Users' };

  if (isError) {
    return (
      <div>
        <AdminPageHeader back={back} title="User profile" />
        <AdminErrorState title="Couldn't load this user" onRetry={() => refetch()} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div aria-busy="true">
        <div className="ds-skel mb-2 h-3 w-16" />
        <div className="ds-skel mb-6 h-8 w-64" />
        <AdminSkeletonCards count={3} />
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        <AdminPageHeader back={back} title="User profile" />
        <AdminEmptyState
          icon={UserX}
          title="User not found"
          description={isProduction ? 'This profile is not in the live user directory.' : 'This profile is not in the demo dataset.'}
          action={<Link to="/admin/users" className="adm-btn adm-press">Back to users</Link>}
        />
      </div>
    );
  }

  const sections = productionSections(user);
  // Daisy: split "known" facts from "not wired yet" placeholders so real data isn't buried under 8 grey cards.
  const known = sections.filter((s) => !/not captured|unavailable|no detailed|will appear|will list|no billing record/i.test(s.body));
  const pending = sections.filter((s) => !known.includes(s));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        back={back}
        title={user.name}
        description={[user.email, user.role, user.country]
          .filter((v) => v && v !== 'undefined' && !/^[-—\s]+$/.test(String(v)))
          .join(' · ')}
        actions={user.status ? <AdminStatusBadge status={user.status} /> : null}
      />

      <dl className="adm-reveal grid grid-cols-1 divide-y divide-ds-divider overflow-hidden rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Company', value: user.company || '—' },
          { label: 'Workspaces', value: user.workspaceCount ?? 0 },
          { label: 'Signed up', value: user.signupDate ? format(new Date(user.signupDate), 'MMM d, yyyy') : '—' },
        ].map((f) => (
          <div key={f.label} className="flex items-center justify-between gap-4 p-4 sm:block sm:p-6">
            <dt className="text-[12px] font-medium text-ds-text-2">{f.label}</dt>
            <dd className="num text-[16px] font-semibold text-ds-text-1 sm:mt-2 sm:text-[20px]">{f.value}</dd>
          </div>
        ))}
      </dl>

      {known.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {known.map((section) => (
            <AdminSection key={section.title} title={section.title}>
              <p className="text-[14px] leading-6 text-ds-text-2">{section.body}</p>
            </AdminSection>
          ))}
        </div>
      ) : null}

      {pending.length > 0 ? (
        <AdminSection title="Not tracked yet" description="These will fill in automatically once the matching events are connected.">
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {pending.map((section) => (
              <li key={section.title} className="flex items-start gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#CBD5E1]" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-ds-text-1">{section.title}</p>
                  <p className="text-[12px] leading-4 text-ds-text-3">{section.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </AdminSection>
      ) : null}
    </div>
  );
}
