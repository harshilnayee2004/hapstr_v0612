import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, Badge, LoadingSpinner } from '@/components/ui/card';
import { PublicNav } from '@/components/layout/AppShell';
import { RelationshipPath } from '@/components/network/RelationshipPath';
import { formatCurrency } from '@/lib/utils';
import { Handshake, ArrowRight } from 'lucide-react';

export default function InvitePage() {
  const { token } = useParams();
  const { user, enterDemo } = useAuth();
  const navigate = useNavigate();
  const [referral, setReferral] = useState(null);
  const [path, setPath] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    (async () => {
      const ref = await dataApi.getReferralByInviteToken(token);
      setReferral(ref);
      if (ref) {
        const paths = await dataApi.listReferralPaths(ref.id);
        if (paths[0]?.path_json) {
          try {
            setPath(JSON.parse(paths[0].path_json));
          } catch {
            setPath(null);
          }
        }
      }
      setLoading(false);
    })();
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    if (!user) {
      enterDemo();
    }
    if (referral) {
      await dataApi.updateReferral(referral.id, {
        status: 'accepted',
        receiving_agent_id: referral.recipient_name ? 'agent-pending' : referral.receiving_agent_id,
      });
    }
    navigate(user ? `/app/referrals/${referral?.id}` : '/app');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-soft flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!referral) {
    return (
      <div className="min-h-screen bg-soft">
        <PublicNav />
        <div className="flex items-center justify-center min-h-[60vh]">
          <p className="text-ink/50">Invitation not found or expired.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-soft">
      <PublicNav />
      <div className="max-w-lg mx-auto px-6 pt-32 pb-16 animate-fade-up">
        <Card className="shadow-xl">
          <CardContent className="pt-8 pb-8">
            <div className="text-center mb-6">
              <Handshake className="h-10 w-10 text-teal mx-auto mb-3" />
              <h1 className="font-display text-2xl font-bold text-ink">Referral Invitation</h1>
              <p className="text-sm text-ink/55 mt-2">You&rsquo;ve been invited to accept a referral opportunity.</p>
            </div>

            <div className="space-y-4 text-sm">
              <div className="p-4 bg-soft rounded-xl">
                <p className="text-xs text-ink/40 uppercase tracking-wide mb-1">Opportunity</p>
                <p className="font-medium text-ink">{referral.find_query || referral.notes || 'Referral opportunity'}</p>
                {referral.preferred_market && (
                  <p className="text-ink/50 mt-1">{referral.preferred_market}</p>
                )}
              </div>

              {referral.success_fee_amount != null && (
                <div className="p-4 bg-teal/5 rounded-xl border border-teal/15">
                  <p className="text-xs text-ink/40 uppercase tracking-wide mb-1">Success Fee</p>
                  <p className="font-display text-xl font-bold text-teal">{formatCurrency(referral.success_fee_amount)}</p>
                  <p className="text-xs text-ink/50 mt-1">Payment only if successful outcome</p>
                </div>
              )}

              {path && (
                <div>
                  <p className="text-xs text-ink/40 uppercase tracking-wide mb-2">How you&rsquo;re connected</p>
                  <RelationshipPath path={path} />
                </div>
              )}

              <Badge variant="teal" className="capitalize">{referral.vertical_slug?.replace('_', ' ') || 'real estate'}</Badge>
            </div>

            <Button variant="teal" className="w-full mt-8 gap-2" disabled={accepting} onClick={handleAccept}>
              {user ? 'Accept Referral' : 'Create Account & Accept'} <ArrowRight className="h-4 w-4" />
            </Button>
            {!user && (
              <p className="text-xs text-ink/40 mt-3 text-center">
                Already have an account? <Link to="/login" className="text-teal hover:underline">Sign in</Link>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
