import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { dataApi } from '@/lib/dataApi';
import { addPaymentMethod } from '@/services/stripeMock';
import { markReferralClosed } from '@/services/referralLifecycle';
import { buildFeeBreakdown, suggestReferrerAsk } from '@/services/feeBreakdown';
import { AppShell } from '@/components/layout/AppShell';
import { RelationshipPath } from '@/components/network/RelationshipPath';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScoreRing, Badge, Card, CardContent, LoadingSpinner } from '@/components/ui/card';
import { formatCurrency, STATUS_LABELS, PAYMENT_TERMS } from '@/lib/utils';
import { ArrowLeft, CheckCircle, Clock, X } from 'lucide-react';

const STATUS_FLOW = ['new', 'matched', 'accepted', 'contacted', 'showing', 'offer', 'under_contract', 'closed'];

export default function ReferralDetail() {
  const { id } = useParams();
  const { agent, updateAgent } = useAuth();
  const [referral, setReferral] = useState(null);
  const [events, setEvents] = useState([]);
  const [agents, setAgents] = useState([]);
  const [referralPath, setReferralPath] = useState(null);
  const [pathNodes, setPathNodes] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAccept, setShowAccept] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [accepting, setAccepting] = useState(false);

  const load = async () => {
    const [ref, evts, ags, paths] = await Promise.all([
      dataApi.getReferral(id),
      dataApi.listEvents(id),
      dataApi.listAgents(),
      dataApi.listReferralPaths(id),
    ]);
    setReferral(ref);
    setEvents(evts);
    setAgents(ags);
    if (paths[0]) {
      setReferralPath(paths[0]);
      try {
        setPathNodes(JSON.parse(paths[0].path_json));
      } catch {
        setPathNodes(null);
      }
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const updateStatus = async (newStatus) => {
    if (newStatus === 'closed') {
      await markReferralClosed(dataApi, {
        referral,
        closedByAgentId: agent?.id,
        purchasePrice: referral.estimated_value || referral.budget || 0,
      });
      load();
      return;
    }
    await dataApi.updateReferral(id, { status: newStatus });
    await dataApi.createEvent({
      referral_id: id,
      event_type: 'status_change',
      from_status: referral.status,
      to_status: newStatus,
      note: `Status updated to ${STATUS_LABELS[newStatus]}`,
      created_by: agent?.id,
    });
    load();
  };

  const verticalSlug = referral?.vertical_slug || 'real_estate';
  const dealValue = referral?.estimated_value || referral?.budget || 0;
  const persistedAsk = Number(referral?.referrer_ask_amount);
  const referrerAsk =
    Number.isFinite(persistedAsk) && persistedAsk > 0
      ? persistedAsk
      : suggestReferrerAsk(dealValue, verticalSlug);
  const feeBreakdown = buildFeeBreakdown({
    dealValue,
    referrerAsk,
    connectorCount: (pathNodes || []).filter((n) => n.role === 'connector').length,
    verticalSlug,
  });
  // Prefer persisted connector / total when already locked on the referral
  const persistedConnector = Number(referral?.connector_reward_amount);
  if (Number.isFinite(persistedConnector) && persistedConnector > 0) {
    feeBreakdown.connector_reward_amount = persistedConnector;
  }
  const persistedTotal = Number(referral?.success_fee_amount);
  if (Number.isFinite(persistedTotal) && persistedTotal > 0) {
    feeBreakdown.success_fee_amount = persistedTotal;
  } else {
    feeBreakdown.success_fee_amount =
      feeBreakdown.referrer_ask_amount + feeBreakdown.connector_reward_amount;
  }
  const successFee = feeBreakdown.success_fee_amount;

  const handleAccept = async () => {
    setAccepting(true);
    let profile = agent;
    if (profile?.payment_method_status !== 'active') {
      const pm = await addPaymentMethod();
      profile = await updateAgent(profile.id, pm);
    }
    const ask = feeBreakdown.referrer_ask_amount;
    const connectorPool = feeBreakdown.connector_reward_amount;
    await dataApi.createAgreement({
      referral_id: id,
      referring_agent_id: referral.referring_agent_id,
      receiving_agent_id: agent.id,
      // Schema legacy field — store 0; real economics are fixed dollars below
      agreed_percent: 0,
      referrer_amount: ask,
      connector_amount: connectorPool,
      success_fee_amount: successFee,
      payment_terms: PAYMENT_TERMS,
      payment_method_id: profile.stripe_payment_method_id,
      agreement_version: '1.0',
      status: 'authorized',
      accepted_at: new Date().toISOString(),
    });
    await dataApi.updateReferral(id, {
      status: 'accepted',
      receiving_agent_id: agent.id,
      referrer_ask_amount: ask,
      connector_reward_amount: connectorPool,
      success_fee_amount: successFee,
    });
    await dataApi.createEvent({
      referral_id: id,
      event_type: 'accepted',
      to_status: 'accepted',
      note: `Accepted — referrer $${ask.toLocaleString()}, connectors $${connectorPool.toLocaleString()} (fixed)`,
      created_by: agent.id,
    });
    setShowAccept(false);
    setAccepting(false);
    load();
  };

  if (loading) return <AppShell><LoadingSpinner /></AppShell>;
  if (!referral) return <AppShell><p>Referral not found</p></AppShell>;

  const referringAgent = agents.find((a) => a.id === referral.referring_agent_id);
  const receivingAgent = agents.find((a) => a.id === referral.receiving_agent_id);
  const breakdown = referral.score_breakdown ? JSON.parse(referral.score_breakdown) : {};
  const currentIdx = STATUS_FLOW.indexOf(referral.status);
  const canAccept = agent && referral.status === 'matched' && !referral.receiving_agent_id;
  const isRecruiting = referral.vertical_slug === 'recruiting';

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <Link to="/app/referrals" className="flex items-center gap-2 text-sm text-ink/60 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to referrals</Link>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-ink/40">{referral.referral_number}</p>
            <h1 className="font-display text-2xl font-bold text-ink mt-1">
              {referral.address || referral.find_query || `${referral.city || ''}${referral.city ? ', ' : ''}${referral.state || referral.notes || 'Referral'}`}
            </h1>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="teal">{STATUS_LABELS[referral.status]}</Badge>
              <Badge className="capitalize">{referral.opportunity_type}</Badge>
              {referral.vertical_slug && (
                <Badge className="capitalize">{referral.vertical_slug.replace('_', ' ')}</Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4">
            {referral.ai_score && referral.opportunity_type !== 'buyer' && (
              <ScoreRing score={referral.ai_score} />
            )}
            {canAccept && <Button variant="teal" onClick={() => setShowAccept(true)}>Accept Referral</Button>}
          </div>
        </div>

        {pathNodes && (
          <Card>
            <CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-3">How This Referral Connected</h3>
              <RelationshipPath path={pathNodes} />
              {referralPath?.is_in_network ? (
                <p className="text-xs text-teal mt-2">In-network referral — no credits spent</p>
              ) : referral.credits_spent > 0 ? (
                <p className="text-xs text-amber mt-2">{referral.credits_spent} credits spent to unlock</p>
              ) : null}
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <Card><CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">{isRecruiting ? 'Opening Details' : 'Property Details'}</h3>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {!isRecruiting && (
                  <>
                    {referral.listing_url && (
                      <div className="col-span-2">
                        <dt className="text-ink/50">Listing</dt>
                        <dd className="font-medium">
                          <a
                            href={referral.listing_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-teal hover:underline break-all"
                          >
                            {referral.listing_url}
                          </a>
                        </dd>
                      </div>
                    )}
                    {referral.preferred_market && (
                      <div className="col-span-2">
                        <dt className="text-ink/50">Looking for</dt>
                        <dd className="font-medium">{referral.preferred_market}</dd>
                      </div>
                    )}
                    <div><dt className="text-ink/50">Location</dt><dd className="font-medium">{referral.city}{referral.city && referral.state ? ', ' : ''}{referral.state} {referral.zip}</dd></div>
                    <div><dt className="text-ink/50">Type</dt><dd className="font-medium">{referral.property_type}</dd></div>
                  </>
                )}
                {isRecruiting && referral.notes && (
                  <div className="col-span-2"><dt className="text-ink/50">Details</dt><dd className="font-medium whitespace-pre-line">{referral.notes}</dd></div>
                )}
                <div><dt className="text-ink/50">Est. Value</dt><dd className="font-medium">{formatCurrency(referral.estimated_value || referral.budget)}</dd></div>
                <div><dt className="text-ink/50">Timeline</dt><dd className="font-medium">{referral.timeline}</dd></div>
                <div><dt className="text-ink/50">{isRecruiting ? 'Candidate' : 'Client'}</dt><dd className="font-medium">{referral.client_name}</dd></div>
                {!isRecruiting && (
                  <div><dt className="text-ink/50">Financing</dt><dd className="font-medium">{referral.financing_status}</dd></div>
                )}
              </dl>
            </CardContent></Card>

            <Card><CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">Update Status</h3>
              <div className="flex flex-wrap gap-2">
                {STATUS_FLOW.map((s, i) => (
                  <button key={s} onClick={() => updateStatus(s)}
                    disabled={i < currentIdx}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${referral.status === s ? 'bg-teal text-paper' : i <= currentIdx ? 'bg-ink/5 text-ink hover:bg-teal/10' : 'bg-ink/5 text-ink/30 cursor-not-allowed'}`}>
                    {STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </CardContent></Card>

            <Card><CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-4">Timeline</h3>
              <div className="space-y-4">
                {events.length === 0 ? <p className="text-sm text-ink/40">No events yet</p> : events.map((e) => (
                  <div key={e.id} className="flex gap-3">
                    <Clock className="h-4 w-4 text-teal mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-ink">{e.note || e.event_type}</p>
                      <p className="text-xs text-ink/40">{e.from_status && `${e.from_status} → `}{e.to_status}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent></Card>
          </div>

          <div className="space-y-4">
            <Card><CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-3">Agents</h3>
              {referringAgent && <div className="mb-3"><p className="text-xs text-ink/50">Referring</p><p className="text-sm font-medium">{referringAgent.full_name}</p></div>}
              {receivingAgent && <div><p className="text-xs text-ink/50">Receiving</p><p className="text-sm font-medium">{receivingAgent.full_name}</p></div>}
            </CardContent></Card>
            <Card><CardContent className="pt-5">
              <h3 className="font-display font-semibold mb-3">If this closes</h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink/55">To referrer</dt>
                  <dd className="font-semibold">{formatCurrency(feeBreakdown.referrer_ask_amount)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink/55">To network connectors</dt>
                  <dd className="font-semibold">{formatCurrency(feeBreakdown.connector_reward_amount)}</dd>
                </div>
                <div className="flex justify-between gap-3 pt-2 border-t border-ink/10">
                  <dt className="font-medium text-ink">You pay (fixed)</dt>
                  <dd className="font-display text-xl font-bold text-teal">{formatCurrency(successFee)}</dd>
                </div>
              </dl>
              <p className="text-xs text-ink/50 mt-3">
                Fixed dollar amounts only. Charged after MLS updates the deal as closed by you.
              </p>
            </CardContent></Card>
          </div>
        </div>
      </div>

      {showAccept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="bg-paper rounded-2xl max-w-md w-full p-6 shadow-xl animate-fade-up">
            <div className="flex justify-between items-start mb-4">
              <h2 className="font-display text-lg font-bold">Accept Referral</h2>
              <button onClick={() => setShowAccept(false)}><X className="h-5 w-5 text-ink/40" /></button>
            </div>
            <p className="text-sm text-ink/60 mb-2">
              Payment only if successful outcome. You are not paying for a lead.
            </p>
            <p className="text-xs text-ink/45 mb-4">
              We charge only after MLS updates the deal as closed by you. All amounts below are fixed
              dollars.
            </p>

            <div className="rounded-xl border border-ink/10 bg-soft/80 p-4 mb-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-ink/60">Goes to the referrer</span>
                <strong>{formatCurrency(feeBreakdown.referrer_ask_amount)}</strong>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink/60">Goes to network connectors</span>
                <strong>{formatCurrency(feeBreakdown.connector_reward_amount)}</strong>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-ink/10 text-teal">
                <span className="font-semibold">Total you authorize</span>
                <strong className="font-display text-lg">{formatCurrency(successFee)}</strong>
              </div>
            </div>

            {agent?.payment_method_status === 'active' ? (
              <div className="flex items-center gap-2 p-3 bg-teal/5 rounded-lg mb-4 text-sm">
                <CheckCircle className="h-4 w-4 text-teal" />
                {agent.payment_method_brand} •••• {agent.payment_method_last4}
              </div>
            ) : (
              <p className="text-sm text-amber mb-4">A payment method will be added (Visa •••• 4242 mock).</p>
            )}

            <label className="flex items-start gap-3 mb-6 cursor-pointer">
              <Checkbox checked={termsAccepted} onCheckedChange={setTermsAccepted} className="mt-0.5" />
              <span className="text-xs text-ink/70 leading-relaxed">{PAYMENT_TERMS}</span>
            </label>

            <Button variant="teal" className="w-full" disabled={!termsAccepted || accepting} onClick={handleAccept}>
              {accepting ? 'Processing...' : 'Accept & Authorize'}
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
