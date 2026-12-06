import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useVertical } from '@/lib/verticalContext';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingSpinner } from '@/components/ui/card';
import { formatCurrency, cn } from '@/lib/utils';
import { HandHelping, Inbox, ArrowRight, Plus } from 'lucide-react';

function SimpleRow({ refItem }) {
  const title =
    refItem.preferred_market ||
    (refItem.city ? `${refItem.city}, ${refItem.state}` : null) ||
    refItem.find_query ||
    refItem.listing_url ||
    refItem.notes ||
    'Referral';

  return (
    <Link
      to={`/app/referrals/${refItem.id}`}
      className="flex items-center justify-between gap-3 rounded-xl bg-paper border border-ink/8 px-4 py-3 hover:border-teal/35 transition-colors"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink truncate">{title}</p>
        <p className="text-xs text-ink/45 mt-0.5 capitalize">
          {refItem.opportunity_type || 'Opportunity'}
          {refItem.status ? ` · ${refItem.status.replace(/_/g, ' ')}` : ''}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-semibold text-ink tabular-nums">
          {formatCurrency(refItem.success_fee_amount || refItem.estimated_value || refItem.budget)}
        </p>
        <ArrowRight className="h-3.5 w-3.5 text-ink/25 ml-auto mt-1" />
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { agent } = useAuth();
  const { verticalSlug } = useVertical();
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dataApi
      .listReferrals()
      .then(setReferrals)
      .finally(() => setLoading(false));
  }, [agent?.id]);

  if (loading) {
    return (
      <AppShell>
        <LoadingSpinner />
      </AppShell>
    );
  }

  const mine = referrals.filter((r) => !r.vertical_slug || r.vertical_slug === verticalSlug);
  const sending = mine.filter((r) => r.referring_agent_id === agent?.id).slice(0, 4);
  const receiving = mine
    .filter(
      (r) =>
        r.receiving_agent_id === agent?.id ||
        (!r.receiving_agent_id && ['matched', 'new'].includes(r.status))
    )
    .slice(0, 4);

  const firstName = agent?.full_name?.split(' ')[0] || '';

  return (
    <AppShell>
      <div className="space-y-8 animate-fade-up max-w-3xl mx-auto">
        <div className="text-center sm:text-left">
          <h1 className="font-display text-3xl font-bold text-ink">
            {firstName ? `Hi, ${firstName}` : 'Welcome'}
          </h1>
          <p className="text-ink/55 mt-2 text-base">What do you need today?</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Link
            to="/app/referrals/new"
            className={cn(
              'group rounded-2xl border border-ink/10 bg-paper p-6 text-left',
              'hover:border-teal/40 hover:shadow-md transition-all'
            )}
          >
            <div className="h-12 w-12 rounded-xl bg-teal/10 text-teal flex items-center justify-center mb-4 group-hover:bg-teal group-hover:text-paper transition-colors">
              <HandHelping className="h-6 w-6" />
            </div>
            <p className="font-display text-xl font-bold text-ink">I need help</p>
            <p className="text-sm text-ink/55 mt-1.5 leading-relaxed">
              Send a referral — a buyer looking for a home, or a listing that needs a buyer.
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal">
              <Plus className="h-4 w-4" /> New referral
            </p>
          </Link>

          <Link
            to="/app/opportunities"
            className={cn(
              'group rounded-2xl border border-ink/10 bg-paper p-6 text-left',
              'hover:border-teal/40 hover:shadow-md transition-all'
            )}
          >
            <div className="h-12 w-12 rounded-xl bg-amber/10 text-amber flex items-center justify-center mb-4 group-hover:bg-amber group-hover:text-paper transition-colors">
              <Inbox className="h-6 w-6" />
            </div>
            <p className="font-display text-xl font-bold text-ink">I receive</p>
            <p className="text-sm text-ink/55 mt-1.5 leading-relaxed">
              See opportunities sent to you. Accept only if you can close — pay only when MLS shows closed.
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-amber">
              View opportunities <ArrowRight className="h-4 w-4" />
            </p>
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-ink">My referrals</h2>
              <Link to="/app/referrals" className="text-xs font-semibold text-teal hover:underline">
                See all
              </Link>
            </div>
            <div className="space-y-2">
              {sending.length === 0 ? (
                <p className="text-sm text-ink/40 text-center py-8 rounded-xl bg-paper border border-dashed border-ink/10">
                  No referrals yet
                </p>
              ) : (
                sending.map((r) => <SimpleRow key={r.id} refItem={r} />)
              )}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-ink">Incoming</h2>
              <Link to="/app/opportunities" className="text-xs font-semibold text-teal hover:underline">
                See all
              </Link>
            </div>
            <div className="space-y-2">
              {receiving.length === 0 ? (
                <p className="text-sm text-ink/40 text-center py-8 rounded-xl bg-paper border border-dashed border-ink/10">
                  Nothing to review
                </p>
              ) : (
                receiving.map((r) => <SimpleRow key={r.id} refItem={r} />)
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
