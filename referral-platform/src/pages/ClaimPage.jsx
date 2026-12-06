import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, LoadingSpinner } from '@/components/ui/card';
import { PublicNav } from '@/components/layout/AppShell';
import { formatCurrency } from '@/lib/utils';
import { Gift, ArrowRight } from 'lucide-react';

export default function ClaimPage() {
  const { token } = useParams();
  const { user, enterDemo } = useAuth();
  const navigate = useNavigate();
  const [reward, setReward] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    dataApi.getRewardByToken(token).then(setReward).finally(() => setLoading(false));
  }, [token]);

  const handleClaim = async () => {
    setClaiming(true);
    if (!user) {
      enterDemo();
      navigate('/app/rewards');
      return;
    }
    if (reward) {
      await dataApi.updateRewardRecord(reward.id, { status: 'claimed', is_registered: true });
    }
    navigate('/app/rewards');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-soft flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!reward) {
    return (
      <div className="min-h-screen bg-soft">
        <PublicNav />
        <div className="flex items-center justify-center min-h-[60vh]">
          <p className="text-ink/50">Reward not found or expired.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-soft">
      <PublicNav />
      <div className="max-w-md mx-auto px-6 pt-32 pb-16 animate-fade-up">
        <Card className="shadow-xl border-teal/20">
          <CardContent className="pt-10 pb-10 text-center">
            <Gift className="h-12 w-12 text-teal mx-auto mb-4" />
            <h1 className="font-display text-2xl font-bold text-ink">You Have a Referral Reward</h1>
            <p className="text-ink/55 mt-2 text-sm">A connector reward is waiting for you.</p>
            <p className="font-display text-4xl font-bold text-teal mt-6">{formatCurrency(reward.amount)}</p>
            <p className="text-xs text-ink/40 mt-2 capitalize">{reward.role} reward</p>
            <Button variant="teal" className="w-full mt-8 gap-2" disabled={claiming} onClick={handleClaim}>
              {user ? 'Claim Reward' : 'Create Account & Claim'} <ArrowRight className="h-4 w-4" />
            </Button>
            {!user && (
              <p className="text-xs text-ink/40 mt-3">
                Already have an account? <Link to="/login" className="text-teal hover:underline">Sign in</Link>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
