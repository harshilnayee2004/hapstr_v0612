import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, LoadingSpinner } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency, STATUS_LABELS } from '@/lib/utils';
import { Sparkles } from 'lucide-react';

export default function Opportunities() {
  const { agent } = useAuth();
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dataApi.listReferrals().then((refs) => {
      const open = refs.filter((r) =>
        ['new', 'matched'].includes(r.status) &&
        r.referring_agent_id !== agent?.id &&
        (!r.receiving_agent_id || r.status === 'matched')
      );
      setReferrals(open);
    }).finally(() => setLoading(false));
  }, [agent]);

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-teal" /> Opportunities
          </h1>
          <p className="text-sm text-ink/60 mt-1">Available referrals in your markets. Pay only when you close.</p>
        </div>

        {loading ? <LoadingSpinner /> : referrals.length === 0 ? (
          <div className="text-center py-16 text-ink/40">No open opportunities right now.</div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {referrals.map((r) => (
              <div key={r.id} className="bg-paper rounded-xl border border-ink/8 p-5 hover:border-teal/30 hover:shadow-sm transition-all">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-mono text-ink/40">{r.referral_number}</p>
                    <h3 className="font-display font-semibold text-ink mt-1">{r.city}, {r.state}</h3>
                    <p className="text-sm text-ink/60 capitalize mt-1">{r.opportunity_type} · {r.property_type}</p>
                  </div>
                  {r.ai_score && r.opportunity_type !== 'buyer' && (
                    <span className="text-2xl font-bold text-teal" title="Lead quality score">
                      {r.ai_score}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-ink/5">
                  <div className="text-sm">
                    <span className="text-ink/50">Est. fee </span>
                    <span className="font-medium">{formatCurrency(r.estimated_referral_fee)}</span>
                  </div>
                  <Badge variant="teal">{STATUS_LABELS[r.status]}</Badge>
                </div>
                <Link to={`/app/referrals/${r.id}`} className="block mt-3">
                  <Button variant="outline" className="w-full" size="sm">View & Accept</Button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
