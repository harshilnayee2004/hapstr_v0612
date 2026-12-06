import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useVertical } from '@/lib/verticalContext';
import { dataApi } from '@/lib/dataApi';
import {
  searchPeopleWithLlm,
  OUTSIDE_NETWORK_CREDITS,
} from '@/services/llmPersonSearch';
import { spend } from '@/services/credits';
import { lookupSuccessFee } from '@/services/successFee';
import { buildFeeBreakdown, suggestReferrerAsk } from '@/services/feeBreakdown';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, Badge } from '@/components/ui/card';
import { RelationshipPath } from '@/components/network/RelationshipPath';
import { generateReferralNumber, formatCurrency } from '@/lib/utils';
import { Search, Loader2, Users, Globe, Sparkles, ExternalLink } from 'lucide-react';

const SEARCH_STEPS = [
  'Understanding who you need',
  'Searching the live web',
  'Resolving real people',
  'Matching your network',
  'Scoring confidence',
  'Building intro paths',
];

function generateToken(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function MatchCard({ match, tone = 'teal', processing, onPrimary, primaryLabel, creditsLabel }) {
  const isTeal = tone === 'teal';
  const scoreClass = isTeal ? 'text-teal' : 'text-amber';
  return (
    <Card className={isTeal ? 'hover:border-teal/30 transition-colors' : 'hover:border-amber/30 transition-colors'}>
      <CardContent className="pt-5 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-ink">{match.agent.full_name}</p>
              <span className={`text-xs font-bold tabular-nums ${scoreClass}`}>
                {match.match_score}%
              </span>
              {match.agent.is_web_result && (
                <Badge className="bg-amber/10 text-amber text-[10px]">Web find</Badge>
              )}
              {!match.agent.is_web_result && match.why_match && (
                <Badge variant="outline" className="text-[10px]">AI-confirmed</Badge>
              )}
            </div>
            <p className="text-sm text-ink/50 mt-0.5">
              {match.agent.brokerage} · {match.agent.specialties || match.agent.markets}
            </p>
            {match.why_match && (
              <p className="text-sm text-ink/70 mt-2">{match.why_match}</p>
            )}
            {Array.isArray(match.evidence) && match.evidence.length > 0 && (
              <ul className="mt-2 space-y-1">
                {match.evidence.slice(0, 3).map((item) => (
                  <li key={item} className="text-xs text-ink/45">• {item}</li>
                ))}
              </ul>
            )}
            {match.profile_url && (
              <a
                href={match.profile_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-teal mt-2 hover:underline"
              >
                Public profile <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <RelationshipPath path={match.path} className="mt-3" />
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <Badge className={isTeal ? undefined : 'bg-amber/10 text-amber text-xs'} variant={isTeal ? 'teal' : undefined}>
              {creditsLabel}
            </Badge>
            <Button
              variant={isTeal ? 'teal' : 'outline'}
              size="sm"
              disabled={processing === match.agent.id || (match.agent.is_web_result && !isTeal)}
              onClick={onPrimary}
            >
              {processing === match.agent.id
                ? 'Creating...'
                : match.agent.is_web_result && !isTeal
                  ? 'Web-only (preview)'
                  : primaryLabel}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function FindSomeone() {
  const { agent } = useAuth();
  const { verticalSlug, vertical } = useVertical();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [results, setResults] = useState(null);
  const [processing, setProcessing] = useState(null);
  const [confirmUnlock, setConfirmUnlock] = useState(null);
  const [searchMeta, setSearchMeta] = useState(null);

  const runSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setResults(null);
    setSearchMeta(null);
    setStepIndex(0);

    let cancelled = false;
    const progress = (async () => {
      for (let i = 0; i < SEARCH_STEPS.length; i++) {
        if (cancelled) return;
        setStepIndex(i);
        await new Promise((r) => setTimeout(r, 700));
      }
    })();

    try {
      const [agents, connections] = await Promise.all([
        dataApi.listAgents(),
        dataApi.listNetworkConnections(),
      ]);

      const found = await searchPeopleWithLlm({
        query: query.trim(),
        currentAgent: agent,
        agents,
        connections,
        verticalLabel: vertical?.name || 'Real Estate',
      });

      setResults(found);
      setSearchMeta({
        source: found.source,
        query_interpretation: found.query_interpretation,
        search_notes: found.search_notes,
        llm_error: found.llm_error,
      });
    } catch (err) {
      setSearchMeta({
        source: 'error',
        llm_error: err?.message || String(err),
        search_notes: 'Person search failed.',
      });
      setResults({ inNetwork: [], outsideNetwork: [] });
    } finally {
      cancelled = true;
      await progress;
      setSearching(false);
    }
  };

  const createReferralFromMatch = async (match, { spendCredits = false }) => {
    setProcessing(match.agent.id);
    try {
      if (spendCredits) {
        await spend(agent.id, match.credits_cost, {
          reason: 'unlock_referral',
          note: `Unlock referral to ${match.agent.full_name}`,
        });
      }

      const dealValue = match.agent.price_max || 500000;
      const ask = suggestReferrerAsk(dealValue, verticalSlug);
      const breakdown = buildFeeBreakdown({
        dealValue,
        referrerAsk: ask,
        connectorCount: (match.path || []).filter((n) => n.role === 'connector').length,
        verticalSlug,
      });
      const inviteToken = spendCredits ? generateToken('inv') : '';

      const referral = await dataApi.createReferral({
        referral_number: generateReferralNumber(),
        referring_agent_id: agent.id,
        receiving_agent_id: spendCredits || match.agent.is_web_result ? null : match.agent.id,
        opportunity_type: vertical.opportunityTypes?.[0] || 'buyer',
        vertical_slug: verticalSlug,
        find_query: query,
        network_level: match.network_level,
        credits_spent: spendCredits ? match.credits_cost : 0,
        estimated_value: dealValue,
        referrer_ask_amount: breakdown.referrer_ask_amount,
        connector_reward_amount: breakdown.connector_reward_amount,
        success_fee_amount: breakdown.success_fee_amount,
        success_fee_band_id: lookupSuccessFee(verticalSlug, dealValue).band_id,
        invite_token: inviteToken,
        recipient_email: match.agent.email,
        recipient_name: match.agent.full_name,
        status: spendCredits || match.agent.is_web_result ? 'new' : 'matched',
        notes: `Find Someone (AI): ${query}${match.why_match ? ` — ${match.why_match}` : ''}`,
        preferred_market: match.agent.markets?.split(',')[0] || '',
        created_by: agent.id,
      });

      await dataApi.createReferralPath({
        referral_id: referral.id,
        target_agent_id: match.agent.is_web_result ? null : match.agent.id,
        network_level: match.network_level,
        path_json: JSON.stringify(match.path),
        is_in_network: match.is_in_network,
        credits_cost: match.credits_cost,
      });

      if (spendCredits) {
        navigate(`/invite/${inviteToken}`);
      } else {
        navigate(`/app/referrals/${referral.id}`);
      }
    } catch (err) {
      alert(err.message || 'Failed to create referral');
    } finally {
      setProcessing(null);
      setConfirmUnlock(null);
    }
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-up">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-teal mb-2">
            {vertical?.terminology?.findSomeone || 'Find Someone'}
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-ink">
            Who are you looking for?
          </h1>
          <p className="text-ink/55 mt-2 max-w-lg mx-auto text-sm">
            Live AI search for real people on the web, then maps them onto your network when possible.
          </p>
        </div>

        <form onSubmit={runSearch} className="relative max-w-2xl mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-ink/30" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g. "Jordan Lee Compass Austin" or "Miami waterfront listing agent"'
            className="pl-12 pr-32 h-14 text-base rounded-2xl border-ink/10 shadow-sm"
          />
          <Button
            type="submit"
            variant="teal"
            disabled={searching || !query.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-10"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
          </Button>
        </form>

        {searching && (
          <Card className="max-w-2xl mx-auto border-teal/20">
            <CardContent className="pt-6 pb-6">
              <div className="flex items-center gap-3 mb-4">
                <Sparkles className="h-5 w-5 text-teal animate-pulse" />
                <span className="text-sm font-medium text-ink">
                  Live AI person search (web + network)...
                </span>
              </div>
              <div className="space-y-2">
                {SEARCH_STEPS.map((step, i) => (
                  <div
                    key={step}
                    className={`flex items-center gap-3 text-sm transition-opacity ${
                      i <= stepIndex ? 'opacity-100' : 'opacity-30'
                    }`}
                  >
                    {i < stepIndex ? (
                      <span className="h-5 w-5 rounded-full bg-teal text-paper flex items-center justify-center text-[10px]">✓</span>
                    ) : i === stepIndex ? (
                      <Loader2 className="h-5 w-5 text-teal animate-spin" />
                    ) : (
                      <span className="h-5 w-5 rounded-full border border-ink/15" />
                    )}
                    <span className={i === stepIndex ? 'font-medium text-ink' : 'text-ink/50'}>{step}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {searchMeta && !searching && (
          <Card className="max-w-2xl mx-auto border-ink/10">
            <CardContent className="pt-4 pb-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={searchMeta.source === 'llm_live' ? 'teal' : 'outline'}>
                  {searchMeta.source === 'llm_live'
                    ? 'Live AI + web'
                    : searchMeta.source === 'local_fallback'
                      ? 'Local fallback'
                      : searchMeta.source || 'Search'}
                </Badge>
                {searchMeta.llm_error && (
                  <span className="text-xs text-amber">AI call failed — used fallback</span>
                )}
              </div>
              {searchMeta.query_interpretation && (
                <p className="text-sm text-ink">
                  <span className="font-medium">Understood as:</span> {searchMeta.query_interpretation}
                </p>
              )}
              {searchMeta.search_notes && (
                <p className="text-xs text-ink/50">{searchMeta.search_notes}</p>
              )}
              {searchMeta.llm_error && (
                <p className="text-xs text-ink/40 font-mono break-all">{searchMeta.llm_error}</p>
              )}
              <p className="text-[11px] text-ink/40">
                Tip: use a real Base44 login (not Quick test) so InvokeLLM can search the live web.
              </p>
            </CardContent>
          </Card>
        )}

        {results && (
          <div className="space-y-10">
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Users className="h-5 w-5 text-teal" />
                <h2 className="font-display text-lg font-semibold text-ink">Found in your network</h2>
                <Badge variant="teal">Free</Badge>
              </div>
              {results.inNetwork.length === 0 ? (
                <p className="text-sm text-ink/40 py-6 text-center bg-soft rounded-xl">
                  No in-network matches for this query.
                </p>
              ) : (
                <div className="space-y-3">
                  {results.inNetwork.map((match) => (
                    <MatchCard
                      key={match.agent.id}
                      match={match}
                      tone="teal"
                      processing={processing}
                      creditsLabel="Free"
                      primaryLabel="Request Introduction"
                      onPrimary={() => createReferralFromMatch(match, { spendCredits: false })}
                    />
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-center gap-2 mb-4">
                <Globe className="h-5 w-5 text-amber" />
                <h2 className="font-display text-lg font-semibold text-ink">Outside your network</h2>
                <Badge className="bg-amber/10 text-amber">{OUTSIDE_NETWORK_CREDITS} Credits</Badge>
              </div>
              {results.outsideNetwork.length === 0 ? (
                <p className="text-sm text-ink/40 py-6 text-center bg-soft rounded-xl">
                  No outside-network people found for this query.
                </p>
              ) : (
                <div className="space-y-3">
                  {results.outsideNetwork.map((match) => (
                    <MatchCard
                      key={match.agent.id}
                      match={match}
                      tone="amber"
                      processing={processing}
                      creditsLabel={`${OUTSIDE_NETWORK_CREDITS} Credits`}
                      primaryLabel="Unlock Referral"
                      onPrimary={() => setConfirmUnlock(match)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {confirmUnlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
          <div className="bg-paper rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold mb-2">Unlock Referral</h2>
            <p className="text-sm text-ink/60 mb-4">
              Spend <strong>{OUTSIDE_NETWORK_CREDITS} credits</strong> to unlock a referral to{' '}
              <strong>{confirmUnlock.agent.full_name}</strong>?
            </p>
            <p className="text-xs text-ink/40 mb-6">
              Fixed success fee:{' '}
              {formatCurrency(
                buildFeeBreakdown({
                  dealValue: confirmUnlock.agent.price_max || 500000,
                  referrerAsk: suggestReferrerAsk(
                    confirmUnlock.agent.price_max || 500000,
                    verticalSlug
                  ),
                  verticalSlug,
                }).success_fee_amount
              )}{' '}
              — payment only if successful outcome.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmUnlock(null)}>
                Cancel
              </Button>
              <Button
                variant="teal"
                className="flex-1"
                disabled={processing}
                onClick={() => createReferralFromMatch(confirmUnlock, { spendCredits: true })}
              >
                Confirm ({OUTSIDE_NETWORK_CREDITS} Credits)
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
