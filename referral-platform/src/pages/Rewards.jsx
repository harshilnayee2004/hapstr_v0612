import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, Badge, LoadingSpinner } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import { Gift } from 'lucide-react';

const STATUS_TONE = {
  pending: 'bg-ink/10 text-ink/60',
  claimable: 'bg-teal/10 text-teal',
  claimed: 'bg-ink/5 text-ink/40',
  expired: 'bg-amber/10 text-amber',
};

export default function Rewards() {
  const { agent } = useAuth();
  const [rewards, setRewards] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!agent) return;
    dataApi.listRewardRecords(agent.id).then(setRewards).finally(() => setLoading(false));
  }, [agent?.id]);

  if (loading) {
    return (
      <AppShell>
        <LoadingSpinner />
      </AppShell>
    );
  }

  const totalEarned = rewards.filter((r) => r.status === 'claimed').reduce((s, r) => s + r.amount, 0);
  const claimable = rewards.filter((r) => r.status === 'claimable');

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-up">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-teal mb-1">Rewards</p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-ink">My Rewards</h1>
          <p className="text-sm text-ink/55 mt-1">
            {formatCurrency(totalEarned)} earned · {claimable.length} claimable
          </p>
        </div>

        {rewards.length === 0 ? (
          <Card>
            <CardContent className="pt-12 pb-12 text-center">
              <Gift className="h-10 w-10 text-ink/20 mx-auto mb-3" />
              <p className="text-ink/50">No rewards yet. Connect referrals through your network to earn.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {rewards.map((r) => (
              <Card key={r.id}>
                <CardContent className="pt-5 pb-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink capitalize">{r.role} reward</p>
                      <Badge className={STATUS_TONE[r.status] || ''}>{r.status}</Badge>
                    </div>
                    <p className="text-xs text-ink/40 mt-1">Referral {r.referral_id}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-bold text-teal">{formatCurrency(r.amount)}</p>
                    {r.status === 'claimable' && r.claim_token && (
                      <Link to={`/claim/${r.claim_token}`} className="text-xs text-teal hover:underline">
                        Claim →
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
