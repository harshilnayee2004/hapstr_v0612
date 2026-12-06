import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useVertical } from '@/lib/verticalContext';
import { listVerticals } from '@/lib/verticals';
import { dataApi } from '@/lib/dataApi';
import { scoreReferral } from '@/services/scoringEngine';
import { matchAgents } from '@/services/matchingEngine';
import {
  buildFeeBreakdown,
  buildFeeBreakdownFromGive,
  suggestReferrerAsk,
} from '@/services/feeBreakdown';
import {
  enrichListingFromUrl,
  applyListingEnrichmentToForm,
  rankMatchesWithListingAgent,
} from '@/services/mlsListingEnrichment';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScoreRing } from '@/components/ui/card';
import { cn, generateReferralNumber, formatCurrency } from '@/lib/utils';
import { ArrowLeft, Send, Loader2, Home, Search, Link2, ChevronDown } from 'lucide-react';

const EMPTY_FORM = {
  opportunity_type: 'buyer',
  address: '',
  city: '',
  state: '',
  zip: '',
  property_type: 'Single Family',
  estimated_value: '',
  budget: '',
  bedrooms: '',
  bathrooms: '',
  client_name: '',
  client_email: '',
  client_phone: '',
  financing_status: 'Pre-approved',
  timeline: '30-60 days',
  motivation: '',
  why_referring: '',
  preferred_market: '',
  listing_url: '',
  notes: '',
  referrer_ask_amount: '',
  willing_to_give_amount: '',
  /** 'take_on_close' = someone closes, I earn $; 'pay_for_intro' = I pay $ for home/buyer intros */
  fee_mode: 'take_on_close',
  role_title: '',
  compensation_band: '',
  location: '',
};

/**
 * Two fee choices (pick one):
 * 1) If I close the deal, I am happy to share $xx
 * 2) Refer me homes / intros → I give $xx to people who make the intro
 */
function FeeChoiceFields({
  intent = 'buyer',
  feeMode,
  takeValue,
  giveValue,
  onModeChange,
  onTakeChange,
  onGiveChange,
}) {
  const isBuyer = intent === 'buyer';
  const choices = [
    {
      key: 'take_on_close',
      title: 'If I close the deal, I am happy to share $xx',
      help: 'Fixed dollar amount. Receiving agents see this exact figure — plus a separate fixed amount for network connectors.',
      value: takeValue,
      onChange: onTakeChange,
      placeholder: 'e.g. 3500',
    },
    {
      key: 'pay_for_intro',
      title: isBuyer
        ? 'I want someone to refer me homes — I am willing to give ($) for people who make an intro'
        : 'I want someone to intro buyers — I am willing to give ($) for people who make an intro',
      help: isBuyer
        ? 'Fixed dollars you pay for home introductions. Paid when an intro leads to a close.'
        : 'Fixed dollars you pay for buyer introductions. Paid when an intro leads to a close.',
      value: giveValue,
      onChange: onGiveChange,
      placeholder: 'e.g. 1500',
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-ink/70">How do you want to pay or get paid?</p>
      {choices.map((choice, idx) => {
        const selected = feeMode === choice.key;
        return (
          <div key={choice.key} className="space-y-2">
            {idx > 0 && (
              <div className="relative flex items-center gap-3 py-0.5">
                <div className="h-px flex-1 bg-ink/10" />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                  or
                </span>
                <div className="h-px flex-1 bg-ink/10" />
              </div>
            )}
            <button
              type="button"
              onClick={() => onModeChange(choice.key)}
              className={cn(
                'w-full text-left rounded-xl border p-4 space-y-2 transition-colors',
                selected
                  ? 'border-teal/40 bg-teal/[0.06] ring-1 ring-teal/20'
                  : 'border-ink/10 bg-paper hover:border-teal/25'
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center',
                    selected ? 'border-teal' : 'border-ink/25'
                  )}
                  aria-hidden
                >
                  {selected ? <span className="h-2 w-2 rounded-full bg-teal" /> : null}
                </span>
                <span className="text-sm font-semibold text-ink leading-snug">{choice.title}</span>
              </div>
              {selected && (
                <div className="pl-7 space-y-2" onClick={(e) => e.stopPropagation()}>
                  <Input
                    type="number"
                    min="0"
                    step="100"
                    value={choice.value}
                    onChange={(e) => choice.onChange(e.target.value)}
                    placeholder={choice.placeholder}
                    className="bg-paper"
                    onClick={(e) => e.stopPropagation()}
                  />
                  <p className="text-[11px] text-ink/45">{choice.help}</p>
                </div>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}

const RE_INTENTS = [
  {
    key: 'buyer',
    opportunity_type: 'buyer',
    icon: Search,
    title: 'a home — my buyer is looking for…',
    description: 'Tell us the area, budget, and what they need.',
  },
  {
    key: 'listing',
    opportunity_type: 'seller',
    icon: Home,
    title: 'a buyer — I have a listing at…',
    description: 'Paste a listing link or enter the address.',
  },
];

export default function NewReferral() {
  const { agent } = useAuth();
  const { verticalSlug, setVerticalSlug } = useVertical();
  const verticals = listVerticals();
  const navigate = useNavigate();
  const [step, setStep] = useState('details');
  const [reIntent, setReIntent] = useState(null); // null | 'buyer' | 'listing'
  const [form, setForm] = useState(EMPTY_FORM);
  const [score, setScore] = useState(null);
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState([]);
  const [expandedAgentId, setExpandedAgentId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [listingEnrichment, setListingEnrichment] = useState(null);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const dealValueFromForm = () =>
    Number(form.estimated_value) || Number(form.budget) || 0;

  /** Typing take → sync give to total. Typing give → sync take from total − connectors. */
  const onFeeModeChange = (mode) => {
    setForm((f) => ({
      ...f,
      fee_mode: mode,
      referrer_ask_amount: mode === 'take_on_close' ? f.referrer_ask_amount : '',
      willing_to_give_amount: mode === 'pay_for_intro' ? f.willing_to_give_amount : '',
    }));
  };

  const onTakeAmountChange = (raw) => {
    const dealValue = dealValueFromForm();
    if (raw === '' || raw == null) {
      setForm((f) => ({ ...f, referrer_ask_amount: '', willing_to_give_amount: '' }));
      return;
    }
    const breakdown = buildFeeBreakdown({
      dealValue,
      referrerAsk: Number(raw) || 0,
      verticalSlug,
    });
    setForm((f) => ({
      ...f,
      fee_mode: 'take_on_close',
      referrer_ask_amount: raw,
      willing_to_give_amount: String(breakdown.success_fee_amount),
    }));
  };

  const onGiveAmountChange = (raw) => {
    const dealValue = dealValueFromForm();
    if (raw === '' || raw == null) {
      setForm((f) => ({ ...f, referrer_ask_amount: '', willing_to_give_amount: '' }));
      return;
    }
    const breakdown = buildFeeBreakdownFromGive({
      dealValue,
      totalGive: Number(raw) || 0,
      verticalSlug,
    });
    setForm((f) => ({
      ...f,
      fee_mode: 'pay_for_intro',
      willing_to_give_amount: raw,
      referrer_ask_amount: String(breakdown.referrer_ask_amount),
    }));
  };

  const pickIntent = (intent) => {
    setReIntent(intent.key);
    setForm({
      ...EMPTY_FORM,
      opportunity_type: intent.opportunity_type,
      property_type: intent.key === 'listing' ? 'Single Family' : 'Single Family',
    });
  };

  const handleAnalyze = async () => {
    setStep('analyzing');
    await new Promise((r) => setTimeout(r, 1200));
    const input = {
      ...form,
      estimated_value: Number(form.estimated_value) || undefined,
      budget: Number(form.budget) || undefined,
      bedrooms: Number(form.bedrooms) || undefined,
      bathrooms: Number(form.bathrooms) || undefined,
    };
    // Derive city/market from free-text when needed
    if (!input.city && input.preferred_market) {
      input.city = input.preferred_market.split(',')[0].trim();
    }
    if (!input.preferred_market && input.city) {
      input.preferred_market = [input.city, input.state].filter(Boolean).join(', ');
    }
    if (reIntent === 'listing' && input.listing_url && !input.address) {
      input.address = input.listing_url;
    }
    if (reIntent === 'buyer' && !input.motivation && input.notes) {
      input.motivation = input.notes;
    }
    if (reIntent === 'listing' && !input.why_referring) {
      input.why_referring = input.listing_url
        ? `Listing needs a buyer — ${input.listing_url}`
        : 'Listing needs a buyer';
    }

    const result = scoreReferral(input);
    const dealValue = input.estimated_value || input.budget || 0;
    const suggested = suggestReferrerAsk(dealValue, verticalSlug);
    const takeEntered = Number(form.referrer_ask_amount) > 0;
    const giveEntered = Number(form.willing_to_give_amount) > 0;
    const feeMode = form.fee_mode || 'take_on_close';

    let breakdown;
    if (feeMode === 'pay_for_intro' && giveEntered) {
      breakdown = buildFeeBreakdownFromGive({
        dealValue,
        totalGive: Number(form.willing_to_give_amount),
        verticalSlug,
      });
    } else if (feeMode === 'take_on_close' && takeEntered) {
      breakdown = buildFeeBreakdown({
        dealValue,
        referrerAsk: Number(form.referrer_ask_amount),
        verticalSlug,
      });
    } else if (takeEntered) {
      breakdown = buildFeeBreakdown({
        dealValue,
        referrerAsk: Number(form.referrer_ask_amount),
        verticalSlug,
      });
    } else if (giveEntered) {
      breakdown = buildFeeBreakdownFromGive({
        dealValue,
        totalGive: Number(form.willing_to_give_amount),
        verticalSlug,
      });
    } else {
      breakdown = buildFeeBreakdown({
        dealValue,
        referrerAsk: suggested,
        verticalSlug,
      });
    }

    setForm((f) => ({
      ...f,
      referrer_ask_amount: String(breakdown.referrer_ask_amount),
      willing_to_give_amount: String(breakdown.success_fee_amount),
    }));
    setScore({
      ...result,
      ...breakdown,
      deal_value: dealValue,
      estimated_referral_fee: breakdown.success_fee_amount,
    });

    // Enrich MLS / listing URL with live property + listing-agent details (production).
    let enrichment = null;
    const listingUrl = input.listing_url?.trim();
    if (listingUrl && /^https?:\/\//i.test(listingUrl)) {
      try {
        enrichment = await enrichListingFromUrl(listingUrl);
        setListingEnrichment(enrichment);
        const enrichedForm = applyListingEnrichmentToForm(form, enrichment);
        setForm(enrichedForm);
        Object.assign(input, {
          address: enrichedForm.address || input.address,
          city: enrichedForm.city || input.city,
          state: enrichedForm.state || input.state,
          zip: enrichedForm.zip || input.zip,
          estimated_value: Number(enrichedForm.estimated_value) || input.estimated_value,
          bedrooms: Number(enrichedForm.bedrooms) || input.bedrooms,
          bathrooms: Number(enrichedForm.bathrooms) || input.bathrooms,
          preferred_market: enrichedForm.preferred_market || input.preferred_market,
          notes: enrichedForm.notes || input.notes,
          property_type: enrichedForm.property_type || input.property_type,
        });
      } catch (err) {
        console.warn('[MLS enrich]', err?.message || err);
        setListingEnrichment(null);
      }
    } else {
      setListingEnrichment(null);
    }

    const agents = await dataApi.listAgents();
    let matched = matchAgents(input, agents, { excludeAgentId: agent?.id });
    matched = rankMatchesWithListingAgent(matched, enrichment);
    setMatches(matched);
    setSelected(matched.slice(0, 3).map((m) => m.agent_id));
    setExpandedAgentId(matched[0]?.agent_id || null);
    setStep('results');
  };

  const handleSend = async () => {
    setSubmitting(true);
    const input = {
      ...form,
      estimated_value: Number(form.estimated_value) || undefined,
      budget: Number(form.budget) || undefined,
      bedrooms: Number(form.bedrooms) || undefined,
      bathrooms: Number(form.bathrooms) || undefined,
    };
    if (!input.city && input.preferred_market) {
      input.city = input.preferred_market.split(',')[0].trim();
    }
    if (reIntent === 'listing' && input.listing_url && !input.address) {
      input.address = input.listing_url;
    }

    const referral = await dataApi.createReferral({
      ...input,
      referral_number: generateReferralNumber(),
      referring_agent_id: agent?.id || 'agent-005',
      vertical_slug: verticalSlug,
      fee_mode: form.fee_mode || 'take_on_close',
      referrer_ask_amount: score?.referrer_ask_amount ?? (Number(form.referrer_ask_amount) || 0),
      connector_reward_amount: score?.connector_reward_amount || 0,
      success_fee_amount: score?.success_fee_amount,
      find_query:
        verticalSlug === 'recruiting'
          ? `${form.role_title} · ${form.compensation_band} · ${form.location}`
          : reIntent === 'buyer'
            ? `Buyer looking for ${form.preferred_market || form.city || 'a home'}${form.budget ? ` · budget ${form.budget}` : ''}`
            : form.listing_url || form.address || 'Home needs a buyer',
      notes:
        verticalSlug === 'recruiting'
          ? `Role: ${form.role_title}\nComp: ${form.compensation_band}\nLocation: ${form.location}\n${form.notes}`
          : [
              reIntent === 'listing' && form.listing_url ? `Listing: ${form.listing_url}` : '',
              form.notes,
            ]
              .filter(Boolean)
              .join('\n'),
      status: selected.length ? 'matched' : 'new',
      ai_score: score?.ai_score,
      score_breakdown: score?.score_breakdown,
      close_probability: score?.close_probability,
      recommended_action: score?.recommended_action,
      estimated_referral_fee: score?.success_fee_amount,
      created_by: agent?.id,
    });
    for (const m of matches.filter((m) => selected.includes(m.agent_id))) {
      await dataApi.createMatch({
        referral_id: referral.id,
        agent_id: m.agent_id,
        match_score: m.match_score,
        rank: m.rank,
        status: 'sent',
      });
    }
    setSubmitting(false);
    navigate(`/app/referrals/${referral.id}`);
  };

  if (step === 'analyzing') {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-24 animate-fade-up">
          <Loader2 className="h-10 w-10 text-teal animate-spin mb-4" />
          <h2 className="font-display text-xl font-semibold text-ink">{reIntent === 'buyer' ? 'Finding agents for your buyer...' : 'Analyzing referral...'}</h2>
          <p className="text-ink/60 text-sm mt-2">{reIntent === 'buyer'
              ? 'Matching market fit and production stats — who to contact'
              : 'Scoring quality and finding matching agents'}</p>
        </div>
      </AppShell>
    );
  }

  if (step === 'results' || step === 'send') {
    const showScoreBreakdown = reIntent !== 'buyer';
    const breakdown =
      showScoreBreakdown && score?.score_breakdown ? JSON.parse(score.score_breakdown) : {};
    return (
      <AppShell>
        <div className="max-w-3xl mx-auto space-y-8">
          <button
            type="button"
            onClick={() => setStep('details')}
            className="flex items-center gap-2 text-sm text-ink/60 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          {reIntent !== 'buyer' && (
            <div className="bg-paper rounded-2xl border border-ink/8 p-8 text-center">
              <ScoreRing score={score?.ai_score} size={96} />
              <h2 className="font-display text-2xl font-bold text-ink mt-4">
                AI Score: {score?.ai_score}/100
              </h2>
              <p className="text-ink/60 mt-2">{score?.recommended_action}</p>
              <div className="flex justify-center gap-6 mt-4 text-sm flex-wrap">
                <span>
                  Close probability:{' '}
                  <strong className="text-teal">{score?.close_probability}%</strong>
                </span>
              </div>
            </div>
          )}

          {reIntent === 'buyer' && (
            <div className="bg-paper rounded-2xl border border-ink/8 p-6">
              <h2 className="font-display text-xl font-bold text-ink">Agents who can help your buyer</h2>
              <p className="text-sm text-ink/55 mt-1">
                Ranked by market fit and production stats — pick who you want to contact.
              </p>
            </div>
          )}
          {reIntent === 'buyer' ? (
            <>
<div className="bg-paper rounded-xl border border-ink/8 p-6">
            <h3 className="font-display font-semibold text-ink mb-1">
              {reIntent === 'buyer' ? 'Best agents to contact' : 'Recommended Agents'}
            </h3>
            <p className="text-xs text-ink/45 mb-4">
              {reIntent === 'buyer'
                ? 'Sorted by match score and production in this market. Check who you want to send to.'
                : 'Tap an agent for full production stats. Check who you want to send to.'}
            </p>
            <div className="space-y-3">
              {matches.map((m) => {
                const open = expandedAgentId === m.agent_id;
                const checked = selected.includes(m.agent_id);
                const bullets = m.reasons?.length ? m.reasons : [m.why_summary];
                const preview = bullets.slice(0, 3);
                return (
                  <div
                    key={m.agent_id}
                    className={cn(
                      'rounded-xl border transition-colors',
                      open ? 'border-teal/40 bg-teal/[0.03]' : 'border-ink/8 hover:border-teal/30'
                    )}
                  >
                    <div className="flex items-start gap-3 p-4">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          e.stopPropagation();
                          setSelected(
                            e.target.checked
                              ? [...selected, m.agent_id]
                              : selected.filter((id) => id !== m.agent_id)
                          );
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="rounded mt-1.5"
                        aria-label={`Select ${m.agent.full_name}`}
                      />
                      <button
                        type="button"
                        className="flex-1 text-left min-w-0"
                        onClick={() => setExpandedAgentId(open ? null : m.agent_id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-display text-base font-semibold text-ink">
                              {m.headline || `${m.agent.full_name} — ${m.agent.markets?.split(',')[0] || m.agent.display_market || 'Market'}`}
                            </p>
                            <p className="text-xs text-ink/50 mt-0.5">
                              {[m.agent.brokerage, m.agent.license_number && `Lic ${m.agent.license_number}${m.agent.license_state ? ` (${m.agent.license_state})` : ''}`, m.agent.mls_id && `MLS ${m.agent.mls_id}`, m.mls_listing_agent && 'MLS listing agent'].filter(Boolean).join(' · ')}
                            </p>
                            <ul className="mt-2 space-y-1">
                              {(open ? bullets : preview).map((line) => (
                                <li key={line} className="text-sm text-ink/65 leading-snug">
                                  {line}
                                </li>
                              ))}
                              {!open && bullets.length > preview.length && (
                                <li className="text-xs text-teal font-medium pt-0.5">
                                  +{bullets.length - preview.length} more · tap for full stats
                                </li>
                              )}
                            </ul>
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <span className="inline-flex items-center rounded-full bg-teal/10 px-2.5 py-1 text-xs font-bold text-teal tabular-nums">
                              Match: {Math.round(m.match_score)}%
                            </span>
                            <ChevronDown
                              className={cn(
                                'h-4 w-4 text-ink/35 transition-transform',
                                open && 'rotate-180'
                              )}
                            />
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          
          <div className="bg-paper rounded-xl border border-ink/8 p-6 space-y-4">
            <h3 className="font-display font-semibold text-ink">
              {form.fee_mode === 'pay_for_intro' ? 'Your intro budget' : 'Your fee if it closes'}
            </h3>
            <p className="text-sm text-ink/55">
              {form.fee_mode === 'pay_for_intro'
                ? 'What you give people who introduce homes or buyers. Connector share is included below.'
                : 'What you take when someone closes, or the total you give. Connectors get a separate fixed amount.'}
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-ink/70">
                    {form.fee_mode === 'pay_for_intro'
                      ? 'Your share of intro budget ($)'
                      : 'If I close the deal, I am happy to share $xx'}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="100"
                    value={form.referrer_ask_amount}
                    onChange={(e) => {
                      const ask = e.target.value;
                      const dealValue =
                        score?.deal_value ||
                        Number(form.estimated_value) ||
                        Number(form.budget) ||
                        0;
                      const breakdown = buildFeeBreakdown({
                        dealValue,
                        referrerAsk: Number(ask) || 0,
                        verticalSlug,
                      });
                      setForm((f) => ({
                        ...f,
                        referrer_ask_amount: ask,
                        willing_to_give_amount:
                          ask === '' ? '' : String(breakdown.success_fee_amount),
                      }));
                      setScore((s) => ({
                        ...s,
                        ...breakdown,
                        deal_value: dealValue,
                        estimated_referral_fee: breakdown.success_fee_amount,
                      }));
                    }}
                    className="mt-1"
                  />
                </div>
                <div className="relative flex items-center gap-3">
                  <div className="h-px flex-1 bg-ink/10" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                    or
                  </span>
                  <div className="h-px flex-1 bg-ink/10" />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">
                    {form.fee_mode === 'pay_for_intro'
                      ? 'Refer homes — I give ($) for intros'
                      : 'Total I am willing to give ($)'}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="100"
                    value={form.willing_to_give_amount}
                    onChange={(e) => {
                      const give = e.target.value;
                      const dealValue =
                        score?.deal_value ||
                        Number(form.estimated_value) ||
                        Number(form.budget) ||
                        0;
                      const breakdown = buildFeeBreakdownFromGive({
                        dealValue,
                        totalGive: Number(give) || 0,
                        verticalSlug,
                      });
                      setForm((f) => ({
                        ...f,
                        willing_to_give_amount: give,
                        referrer_ask_amount:
                          give === '' ? '' : String(breakdown.referrer_ask_amount),
                      }));
                      setScore((s) => ({
                        ...s,
                        ...breakdown,
                        deal_value: dealValue,
                        estimated_referral_fee: breakdown.success_fee_amount,
                      }));
                    }}
                    className="mt-1"
                    placeholder="Total receiver pays"
                  />
                </div>
              </div>
              <div className="rounded-xl bg-soft border border-ink/5 p-3 text-sm space-y-1.5">
                <p className="flex justify-between gap-2">
                  <span className="text-ink/55">To you (referrer)</span>
                  <strong>{formatCurrency(score?.referrer_ask_amount)}</strong>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-ink/55">To network connectors</span>
                  <strong>{formatCurrency(score?.connector_reward_amount)}</strong>
                </p>
                <p className="flex justify-between gap-2 pt-1.5 border-t border-ink/10 text-teal">
                  <span className="font-medium">Receiver pays on close</span>
                  <strong>{formatCurrency(score?.success_fee_amount)}</strong>
                </p>
              </div>
            </div>
          </div>

          {showScoreBreakdown && (
            <div className="bg-paper rounded-xl border border-ink/8 p-6">
              <h3 className="font-display font-semibold text-ink mb-4">Score Breakdown</h3>
              <div className="space-y-3">
                {Object.values(breakdown).map((b) => (
                  <div key={b.label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-ink/70">{b.label}</span>
                      <span className="font-medium">
                        {b.score}/{b.max}
                      </span>
                    </div>
                    <div className="h-2 bg-ink/5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal rounded-full transition-all duration-700"
                        style={{ width: `${(b.score / b.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}


          {listingEnrichment && (
            <div className="bg-paper rounded-xl border border-teal/25 p-5 space-y-2">
              <h3 className="font-display font-semibold text-ink">MLS / listing details</h3>
              <p className="text-sm text-ink/70">
                {[listingEnrichment.address, listingEnrichment.city, listingEnrichment.state, listingEnrichment.zip]
                  .filter(Boolean)
                  .join(', ') || 'Address from listing'}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink/60">
                {listingEnrichment.list_price ? (
                  <span>List {formatCurrency(listingEnrichment.list_price)}</span>
                ) : null}
                {listingEnrichment.beds != null ? <span>{listingEnrichment.beds} bd</span> : null}
                {listingEnrichment.baths != null ? <span>{listingEnrichment.baths} ba</span> : null}
                {listingEnrichment.sqft ? <span>{listingEnrichment.sqft.toLocaleString()} sqft</span> : null}
                {listingEnrichment.mls_number ? <span>MLS# {listingEnrichment.mls_number}</span> : null}
                {listingEnrichment.mls_board ? <span>{listingEnrichment.mls_board}</span> : null}
              </div>
              {listingEnrichment.listing_agent_name ? (
                <p className="text-sm text-ink">
                  <span className="text-ink/50">Listing agent: </span>
                  <strong>{listingEnrichment.listing_agent_name}</strong>
                  {listingEnrichment.listing_agent_brokerage
                    ? ` · ${listingEnrichment.listing_agent_brokerage}`
                    : ''}
                  {listingEnrichment.listing_agent_license
                    ? ` · Lic ${listingEnrichment.listing_agent_license}`
                    : ''}
                </p>
              ) : (
                <p className="text-xs text-ink/45">Listing agent not found on the public page — matching from your live agent roster.</p>
              )}
            </div>
          )}

                      </>
          ) : (
            <>

          <div className="bg-paper rounded-xl border border-ink/8 p-6 space-y-4">
            <h3 className="font-display font-semibold text-ink">
              {form.fee_mode === 'pay_for_intro' ? 'Your intro budget' : 'Your fee if it closes'}
            </h3>
            <p className="text-sm text-ink/55">
              {form.fee_mode === 'pay_for_intro'
                ? 'What you give people who introduce homes or buyers. Connector share is included below.'
                : 'What you take when someone closes, or the total you give. Connectors get a separate fixed amount.'}
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-ink/70">
                    {form.fee_mode === 'pay_for_intro'
                      ? 'Your share of intro budget ($)'
                      : 'If I close the deal, I am happy to share $xx'}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="100"
                    value={form.referrer_ask_amount}
                    onChange={(e) => {
                      const ask = e.target.value;
                      const dealValue =
                        score?.deal_value ||
                        Number(form.estimated_value) ||
                        Number(form.budget) ||
                        0;
                      const breakdown = buildFeeBreakdown({
                        dealValue,
                        referrerAsk: Number(ask) || 0,
                        verticalSlug,
                      });
                      setForm((f) => ({
                        ...f,
                        referrer_ask_amount: ask,
                        willing_to_give_amount:
                          ask === '' ? '' : String(breakdown.success_fee_amount),
                      }));
                      setScore((s) => ({
                        ...s,
                        ...breakdown,
                        deal_value: dealValue,
                        estimated_referral_fee: breakdown.success_fee_amount,
                      }));
                    }}
                    className="mt-1"
                  />
                </div>
                <div className="relative flex items-center gap-3">
                  <div className="h-px flex-1 bg-ink/10" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                    or
                  </span>
                  <div className="h-px flex-1 bg-ink/10" />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">
                    {form.fee_mode === 'pay_for_intro'
                      ? 'Refer homes — I give ($) for intros'
                      : 'Total I am willing to give ($)'}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="100"
                    value={form.willing_to_give_amount}
                    onChange={(e) => {
                      const give = e.target.value;
                      const dealValue =
                        score?.deal_value ||
                        Number(form.estimated_value) ||
                        Number(form.budget) ||
                        0;
                      const breakdown = buildFeeBreakdownFromGive({
                        dealValue,
                        totalGive: Number(give) || 0,
                        verticalSlug,
                      });
                      setForm((f) => ({
                        ...f,
                        willing_to_give_amount: give,
                        referrer_ask_amount:
                          give === '' ? '' : String(breakdown.referrer_ask_amount),
                      }));
                      setScore((s) => ({
                        ...s,
                        ...breakdown,
                        deal_value: dealValue,
                        estimated_referral_fee: breakdown.success_fee_amount,
                      }));
                    }}
                    className="mt-1"
                    placeholder="Total receiver pays"
                  />
                </div>
              </div>
              <div className="rounded-xl bg-soft border border-ink/5 p-3 text-sm space-y-1.5">
                <p className="flex justify-between gap-2">
                  <span className="text-ink/55">To you (referrer)</span>
                  <strong>{formatCurrency(score?.referrer_ask_amount)}</strong>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-ink/55">To network connectors</span>
                  <strong>{formatCurrency(score?.connector_reward_amount)}</strong>
                </p>
                <p className="flex justify-between gap-2 pt-1.5 border-t border-ink/10 text-teal">
                  <span className="font-medium">Receiver pays on close</span>
                  <strong>{formatCurrency(score?.success_fee_amount)}</strong>
                </p>
              </div>
            </div>
          </div>

          {showScoreBreakdown && (
            <div className="bg-paper rounded-xl border border-ink/8 p-6">
              <h3 className="font-display font-semibold text-ink mb-4">Score Breakdown</h3>
              <div className="space-y-3">
                {Object.values(breakdown).map((b) => (
                  <div key={b.label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-ink/70">{b.label}</span>
                      <span className="font-medium">
                        {b.score}/{b.max}
                      </span>
                    </div>
                    <div className="h-2 bg-ink/5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal rounded-full transition-all duration-700"
                        style={{ width: `${(b.score / b.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}


          {listingEnrichment && (
            <div className="bg-paper rounded-xl border border-teal/25 p-5 space-y-2">
              <h3 className="font-display font-semibold text-ink">MLS / listing details</h3>
              <p className="text-sm text-ink/70">
                {[listingEnrichment.address, listingEnrichment.city, listingEnrichment.state, listingEnrichment.zip]
                  .filter(Boolean)
                  .join(', ') || 'Address from listing'}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink/60">
                {listingEnrichment.list_price ? (
                  <span>List {formatCurrency(listingEnrichment.list_price)}</span>
                ) : null}
                {listingEnrichment.beds != null ? <span>{listingEnrichment.beds} bd</span> : null}
                {listingEnrichment.baths != null ? <span>{listingEnrichment.baths} ba</span> : null}
                {listingEnrichment.sqft ? <span>{listingEnrichment.sqft.toLocaleString()} sqft</span> : null}
                {listingEnrichment.mls_number ? <span>MLS# {listingEnrichment.mls_number}</span> : null}
                {listingEnrichment.mls_board ? <span>{listingEnrichment.mls_board}</span> : null}
              </div>
              {listingEnrichment.listing_agent_name ? (
                <p className="text-sm text-ink">
                  <span className="text-ink/50">Listing agent: </span>
                  <strong>{listingEnrichment.listing_agent_name}</strong>
                  {listingEnrichment.listing_agent_brokerage
                    ? ` · ${listingEnrichment.listing_agent_brokerage}`
                    : ''}
                  {listingEnrichment.listing_agent_license
                    ? ` · Lic ${listingEnrichment.listing_agent_license}`
                    : ''}
                </p>
              ) : (
                <p className="text-xs text-ink/45">Listing agent not found on the public page — matching from your live agent roster.</p>
              )}
            </div>
          )}

          <div className="bg-paper rounded-xl border border-ink/8 p-6">
            <h3 className="font-display font-semibold text-ink mb-1">
              {reIntent === 'buyer' ? 'Best agents to contact' : 'Recommended Agents'}
            </h3>
            <p className="text-xs text-ink/45 mb-4">
              {reIntent === 'buyer'
                ? 'Sorted by match score and production in this market. Check who you want to send to.'
                : 'Tap an agent for full production stats. Check who you want to send to.'}
            </p>
            <div className="space-y-3">
              {matches.map((m) => {
                const open = expandedAgentId === m.agent_id;
                const checked = selected.includes(m.agent_id);
                const bullets = m.reasons?.length ? m.reasons : [m.why_summary];
                const preview = bullets.slice(0, 3);
                return (
                  <div
                    key={m.agent_id}
                    className={cn(
                      'rounded-xl border transition-colors',
                      open ? 'border-teal/40 bg-teal/[0.03]' : 'border-ink/8 hover:border-teal/30'
                    )}
                  >
                    <div className="flex items-start gap-3 p-4">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          e.stopPropagation();
                          setSelected(
                            e.target.checked
                              ? [...selected, m.agent_id]
                              : selected.filter((id) => id !== m.agent_id)
                          );
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="rounded mt-1.5"
                        aria-label={`Select ${m.agent.full_name}`}
                      />
                      <button
                        type="button"
                        className="flex-1 text-left min-w-0"
                        onClick={() => setExpandedAgentId(open ? null : m.agent_id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-display text-base font-semibold text-ink">
                              {m.headline || `${m.agent.full_name} — ${m.agent.markets?.split(',')[0] || m.agent.display_market || 'Market'}`}
                            </p>
                            <p className="text-xs text-ink/50 mt-0.5">
                              {[m.agent.brokerage, m.agent.license_number && `Lic ${m.agent.license_number}${m.agent.license_state ? ` (${m.agent.license_state})` : ''}`, m.agent.mls_id && `MLS ${m.agent.mls_id}`, m.mls_listing_agent && 'MLS listing agent'].filter(Boolean).join(' · ')}
                            </p>
                            <ul className="mt-2 space-y-1">
                              {(open ? bullets : preview).map((line) => (
                                <li key={line} className="text-sm text-ink/65 leading-snug">
                                  {line}
                                </li>
                              ))}
                              {!open && bullets.length > preview.length && (
                                <li className="text-xs text-teal font-medium pt-0.5">
                                  +{bullets.length - preview.length} more · tap for full stats
                                </li>
                              )}
                            </ul>
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <span className="inline-flex items-center rounded-full bg-teal/10 px-2.5 py-1 text-xs font-bold text-teal tabular-nums">
                              Match: {Math.round(m.match_score)}%
                            </span>
                            <ChevronDown
                              className={cn(
                                'h-4 w-4 text-ink/35 transition-transform',
                                open && 'rotate-180'
                              )}
                            />
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

                      </>
          )}

          <Button variant="teal" size="lg" className="w-full gap-2" onClick={handleSend} disabled={submitting}>
            <Send className="h-4 w-4" />{' '}
            {submitting ? 'Sending...' : `Send to ${selected.length} agent${selected.length !== 1 ? 's' : ''}`}
          </Button>
        </div>
      </AppShell>
    );
  }

  const showReForm = verticalSlug === 'real_estate' && reIntent;
  const showRecruiting = verticalSlug === 'recruiting';

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Submit Referral</h1>
          <p className="text-sm text-ink/60 mt-1">Pay only when you close. You are not paying for a lead.</p>
        </div>

        <div className="bg-paper rounded-2xl border border-ink/8 p-6 space-y-5">
          {verticals.length > 1 && (
            <div>
              <label className="text-sm font-medium text-ink/70">Vertical</label>
              <div className="flex gap-2 mt-1">
                {verticals.map((v) => (
                  <button
                    key={v.slug}
                    type="button"
                    onClick={() => {
                      setVerticalSlug(v.slug);
                      setReIntent(null);
                      setForm({ ...EMPTY_FORM, opportunity_type: v.opportunityTypes[0] });
                    }}
                    className={cn(
                      'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                      verticalSlug === v.slug ? 'bg-teal text-paper' : 'bg-ink/5 text-ink/60 hover:bg-ink/10'
                    )}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {verticalSlug === 'real_estate' && !reIntent && (
            <div className="space-y-4">
              <div className="rounded-xl bg-soft/80 border border-ink/5 px-4 py-4">
                <p className="font-display text-xl sm:text-2xl font-semibold text-ink leading-snug">
                  I need a referral for…
                </p>
              </div>
              <div className="grid gap-3">
                {RE_INTENTS.map((intent) => {
                  const Icon = intent.icon;
                  return (
                    <button
                      key={intent.key}
                      type="button"
                      onClick={() => pickIntent(intent)}
                      className="text-left flex gap-4 p-4 rounded-xl border border-ink/10 hover:border-teal/40 hover:bg-teal/[0.03] transition-colors"
                    >
                      <div className="h-11 w-11 rounded-lg bg-teal/10 text-teal flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-display font-semibold text-ink">{intent.title}</p>
                        <p className="text-sm text-ink/55 mt-0.5">{intent.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showReForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAnalyze();
              }}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => setReIntent(null)}
                className="flex items-center gap-1.5 text-sm text-ink/50 hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Change referral type
              </button>

              {reIntent === 'buyer' ? (
                <>
                  <div className="rounded-xl bg-soft/80 border border-ink/5 px-4 py-3">
                    <p className="text-sm text-ink/50">I need a referral for</p>
                    <p className="font-display text-lg font-semibold text-ink leading-snug">
                      a home — my buyer is looking for…
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-ink/70">Looking for</label>
                    <Input
                      value={form.preferred_market}
                      onChange={set('preferred_market')}
                      placeholder="e.g. 3-bed in Austin under $600k, near good schools"
                      className="mt-1"
                      required
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-ink/70">Budget</label>
                      <Input
                        type="number"
                        value={form.budget}
                        onChange={set('budget')}
                        placeholder="600000"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Timeline</label>
                      <Input
                        value={form.timeline}
                        onChange={set('timeline')}
                        placeholder="30-60 days"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Beds</label>
                      <Input type="number" value={form.bedrooms} onChange={set('bedrooms')} className="mt-1" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Baths</label>
                      <Input type="number" value={form.bathrooms} onChange={set('bathrooms')} className="mt-1" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Buyer name</label>
                      <Input
                        value={form.client_name}
                        onChange={set('client_name')}
                        placeholder="Optional"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Financing</label>
                      <Input
                        value={form.financing_status}
                        onChange={set('financing_status')}
                        placeholder="Pre-approved / Cash"
                        className="mt-1"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-ink/70">More detail</label>
                    <textarea
                      value={form.notes}
                      onChange={set('notes')}
                      rows={3}
                      placeholder="Must-haves, neighborhoods to avoid, relocation timeline…"
                      className="mt-1 flex w-full rounded-lg border border-ink/10 bg-paper px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/30"
                    />
                  </div>
                  <FeeChoiceFields
                    intent="buyer"
                    feeMode={form.fee_mode}
                    takeValue={form.referrer_ask_amount}
                    giveValue={form.willing_to_give_amount}
                    onModeChange={onFeeModeChange}
                    onTakeChange={onTakeAmountChange}
                    onGiveChange={onGiveAmountChange}
                  />
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-soft/80 border border-ink/5 px-4 py-3">
                    <p className="text-sm text-ink/50">I need a referral for</p>
                    <p className="font-display text-lg font-semibold text-ink leading-snug">
                      a buyer — I have a listing at…
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-ink/70 flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5" /> Listing link
                    </label>
                    <Input
                      type="url"
                      value={form.listing_url}
                      onChange={set('listing_url')}
                      placeholder="https://www.zillow.com/homedetails/…"
                      className="mt-1"
                    />
                    <p className="text-[11px] text-ink/40 mt-1">Zillow, Redfin, MLS, or your brokerage listing page.</p>
                  </div>
                  <div className="relative flex items-center gap-3 py-1">
                    <div className="h-px flex-1 bg-ink/10" />
                    <span className="text-[11px] uppercase tracking-wide text-ink/35">or enter address</span>
                    <div className="h-px flex-1 bg-ink/10" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-ink/70">Address</label>
                    <Input
                      value={form.address}
                      onChange={set('address')}
                      placeholder="123 Main St"
                      className="mt-1"
                      required={!form.listing_url}
                    />
                  </div>
                  <div className="grid md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-sm font-medium text-ink/70">City</label>
                      <Input value={form.city} onChange={set('city')} className="mt-1" required={!form.listing_url} />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">State</label>
                      <Input value={form.state} onChange={set('state')} className="mt-1" required={!form.listing_url} />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Est. value / list price</label>
                      <Input
                        type="number"
                        value={form.estimated_value}
                        onChange={set('estimated_value')}
                        placeholder="750000"
                        className="mt-1"
                      />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-ink/70">Seller / owner name</label>
                      <Input
                        value={form.client_name}
                        onChange={set('client_name')}
                        placeholder="Optional"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-ink/70">Timeline</label>
                      <Input value={form.timeline} onChange={set('timeline')} className="mt-1" />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-ink/70">Notes for the receiving agent</label>
                    <textarea
                      value={form.notes}
                      onChange={set('notes')}
                      rows={3}
                      placeholder="Motivation to sell, price flexibility, showing instructions…"
                      className="mt-1 flex w-full rounded-lg border border-ink/10 bg-paper px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/30"
                    />
                  </div>
                  <FeeChoiceFields
                    intent="listing"
                    feeMode={form.fee_mode}
                    takeValue={form.referrer_ask_amount}
                    giveValue={form.willing_to_give_amount}
                    onModeChange={onFeeModeChange}
                    onTakeChange={onTakeAmountChange}
                    onGiveChange={onGiveAmountChange}
                  />
                </>
              )}

              <Button type="submit" variant="teal" className="w-full">
                Analyze & Find Agents
              </Button>
            </form>
          )}

          {showRecruiting && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAnalyze();
              }}
              className="space-y-4"
            >
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-ink/70">Opening Type</label>
                  <select
                    value={form.opportunity_type}
                    onChange={set('opportunity_type')}
                    className="mt-1 flex h-10 w-full rounded-lg border border-ink/10 bg-paper px-3 text-sm"
                  >
                    <option value="executive">Executive</option>
                    <option value="professional">Professional</option>
                    <option value="technical">Technical</option>
                    <option value="contract">Contract</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Role Title</label>
                  <Input value={form.role_title} onChange={set('role_title')} className="mt-1" required />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Compensation Band</label>
                  <Input
                    value={form.compensation_band}
                    onChange={set('compensation_band')}
                    placeholder="e.g. $150k–$200k"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Location</label>
                  <Input value={form.location} onChange={set('location')} className="mt-1" required />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Candidate Name</label>
                  <Input value={form.client_name} onChange={set('client_name')} className="mt-1" />
                </div>
                <div>
                  <label className="text-sm font-medium text-ink/70">Timeline</label>
                  <Input value={form.timeline} onChange={set('timeline')} className="mt-1" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-ink/70">Notes</label>
                  <Input value={form.notes} onChange={set('notes')} className="mt-1" />
                </div>
              </div>
              <Button type="submit" variant="teal" className="w-full">
                Analyze & Find Agents
              </Button>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
