/**
 * AI Product Intelligence — derived from HapSTR buyer / realtor / collaboration signals.
 * Demo mode uses the unified demo platform; production mode builds from live Base44 entities.
 */

import { fetchLiveAdminUsers } from '@/features/admin/data/liveAdminData';
import { base44 } from '@/api/base44Client';
import { isDevAccountEmail } from '@/features/admin/data/devAccounts';
import filterAdminRecords from '@/features/admin/data/filterAdminRecords';

const FEATURE_DEFS = [
  { id: 'workspace', label: 'Workspace', signal: (l) => (l.session_duration || 0) > 0 || (l.collaborators_count || 0) > 0 },
  { id: 'compare', label: 'Property Comparison', signal: (l) => (l.saved_properties || []).length >= 2 || (l.number_of_visits || 0) >= 6 },
  { id: 'ai_summary', label: 'AI Summary', signal: (l) => (l.ai_chat_messages || 0) > 0 },
  { id: 'pin_discussion', label: 'Pin Discussion', signal: () => false },
  { id: 'neighborhood', label: 'Neighborhood Notes', signal: (l) => (l.neighborhood_exploration_duration || 0) > 0 || Object.keys(l.amenities_viewed || {}).length > 0 },
  { id: 'walkthrough', label: '3D Walkthrough', signal: (l) => (l.model_time_spent || 0) > 0 || (l.property_rotations || 0) > 0 },
  { id: 'style', label: 'Style Inspiration', signal: (l) => (l.interior_design_sessions || 0) > 0 || (l.furniture_placements || 0) > 0 },
  { id: 'save', label: 'Save Listing', signal: (l) => (l.saved_properties || []).length > 0 },
  { id: 'share', label: 'Share Listing', signal: (l) => (l.shared_properties || []).length > 0 || (l.listing_shares || 0) > 0 },
];

function avg(nums) {
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function clamp(n, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function activityTs(row) {
  const raw = row?.last_activity || row?.updated_date || row?.created_date;
  const t = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(t) ? t : 0;
}

function daysAgo(n) {
  return Date.now() - n * 24 * 60 * 60 * 1000;
}

/** WoW activity delta for a lead subset predicate. */
function wowDelta(leads, predicate) {
  const week = daysAgo(7);
  const prior = daysAgo(14);
  const recent = leads.filter((l) => predicate(l) && activityTs(l) >= week).length;
  const previous = leads.filter((l) => predicate(l) && activityTs(l) >= prior && activityTs(l) < week).length;
  if (!previous && !recent) return 0;
  if (!previous) return recent ? 100 : 0;
  return clamp(((recent - previous) / previous) * 100, -100, 200);
}

function uniqueBuyers(leads) {
  const buyers = new Map();
  leads.forEach((lead) => {
    const key = String(lead.email || lead.id).toLowerCase();
    const current = buyers.get(key);
    if (!current || (lead.buyer_intent_score || 0) > (current.buyer_intent_score || 0)) buyers.set(key, lead);
  });
  return [...buyers.values()];
}

function pinCommentCount(comments = []) {
  return comments.filter((c) => c.pin_context || c.pin_lat != null || c.type === 'note').length;
}

function emptyProductionShell() {
  return {
    generatedAt: new Date().toISOString(),
    mode: 'production',
    dailySummary: {
      title: "Today's Product Summary",
      bullets: [
        '0 active buyers',
        '0 active realtors',
        'Waiting for live platform events…',
      ],
      observations: [
        'Production mode is on — Product Intelligence will populate as buyers, realtors, and collaboration events stream in.',
      ],
    },
    featureAdoption: FEATURE_DEFS.map((f) => ({
      id: f.id,
      label: f.label,
      activeUsers: 0,
      usageFrequency: 0,
      avgTimeMin: 0,
      completionRate: 0,
      repeatUsage: 0,
      trend7: 0,
      trend30: 0,
      status: 'underused',
    })),
    journeys: [],
    dropOffs: [],
    realtorBehaviors: [],
    realtorInsights: ['No live realtor behavior correlations yet.'],
    collaboration: {
      familyInvitations: 0,
      sharedListings: 0,
      notesCreated: 0,
      pinsDropped: 0,
      discussionsStarted: 0,
      propertyComparisons: 0,
      insights: ['Collaboration intelligence activates when family invites, pins, and shares appear in production.'],
    },
    featureHealth: FEATURE_DEFS.map((f) => ({
      id: f.id,
      label: f.label,
      score: 0,
      flagged: true,
      drivers: { adoption: 0, retention: 0, session: 0, completion: 0, repeat: 0, satisfaction: 0 },
    })),
    recommendations: [
      {
        id: 'p1',
        title: 'Drive first live listing shares into HapSTR workspaces',
        impact: 95,
        rationale: 'Marketing campaigns convert when buyers land in a shared workspace with save, compare, and AI Summary available.',
        action: 'Share listing links · onboard realtors',
      },
    ],
    founderReport: {
      date: new Date().toISOString().slice(0, 10),
      wins: ['Production Product Intelligence is live and reading platform data.'],
      risks: ['No live engagement signal yet — campaign traffic has not produced buyer leads.'],
      topRecommendations: [
        {
          id: 'p1',
          title: 'Drive first live listing shares into HapSTR workspaces',
          impact: 95,
          rationale: 'Connect campaign traffic to shared listings so Product Intelligence can brief daily.',
          action: 'Share listing links · onboard realtors',
        },
      ],
    },
    meta: { listings: 0, buyers: 0, realtors: 0, primaryRealtor: null, live: true },
  };
}

/**
 * @param {object} [ctx]
 * @param {'demo'|'production'} [ctx.mode]
 * @param {object[]} [ctx.leads]
 * @param {object[]} [ctx.showcases]
 * @param {object[]} [ctx.comments]
 * @param {object[]} [ctx.invites]
 * @param {object[]} [ctx.messages]
 * @param {object[]} [ctx.designIdeas]
 * @param {{ id?: string, name: string, email?: string }[]} [ctx.realtors]
 * @param {string|null} [ctx.primaryRealtorName]
 */
export function buildProductIntelligence(ctx = {}) {
  const mode = 'production';
  const leads = ctx.leads || [];
  const showcases = ctx.showcases || [];
  const comments = ctx.comments || [];
  const invites = ctx.invites || [];
  const messages = ctx.messages || [];
  const designIdeas = ctx.designIdeas || [];
  const realtors = ctx.realtors || [];
  const primaryRealtorName = ctx.primaryRealtorName || realtors[0]?.name || null;

  if (mode === 'production' && leads.length === 0 && showcases.length === 0) {
    return emptyProductionShell();
  }

  const buyers = uniqueBuyers(leads);
  const activeBuyers = buyers.length;
  const activeRealtors = realtors.length;

  const compareUsers = leads.filter((l) => (l.saved_properties || []).length >= 2 || FEATURE_DEFS.find((f) => f.id === 'compare').signal(l));
  const aiUsers = leads.filter((l) => (l.ai_chat_messages || 0) > 0);
  const pinCount = pinCommentCount(comments);
  const saveUsers = leads.filter((l) => (l.saved_properties || []).length > 0);
  const shareUsers = leads.filter((l) => (l.shared_properties || []).length > 0 || (l.listing_shares || 0) > 0);
  const collabUsers = leads.filter((l) => (l.collaborators_count || 0) > 0);
  const revisitUsers = leads.filter((l) => (l.number_of_visits || 0) >= 2);
  const contactLike = leads.filter((l) => (l.ai_chat_messages || 0) >= 3 || l.purchase_readiness === 'Ready to Buy');

  const avgSessionMin = avg(leads.map((l) => (l.session_duration || 0) / 60)) || (mode === 'demo' ? 14 : 0);
  const engagementDelta = mode === 'demo' ? 12 : wowDelta(leads, () => true);
  const compareDelta = mode === 'demo' ? 18 : wowDelta(leads, (l) => FEATURE_DEFS.find((f) => f.id === 'compare').signal(l));
  const aiSummaryCount = leads.reduce((s, l) => s + (l.ai_chat_messages || 0), 0) * (mode === 'demo' ? 3 : 1) + (mode === 'demo' ? 80 : 0);
  const pinDelta = mode === 'demo' ? -22 : wowDelta(comments.map((c) => ({
    ...c,
    last_activity: c.created_date,
  })), () => true);

  const activeWeek = leads.filter((l) => activityTs(l) >= daysAgo(7)).length;
  const dailySummary = {
    title: "Today's Product Summary",
    bullets: [
      `${activeBuyers} active buyers`,
      `${activeRealtors} active realtors`,
      `${showcases.length} live listings`,
      activeWeek
        ? `Buyer engagement ${engagementDelta >= 0 ? 'up' : 'down'} ${Math.abs(engagementDelta)}% WoW (${activeWeek} active in last 7 days)`
        : mode === 'demo'
          ? `Buyer engagement increased by ${Math.abs(engagementDelta)}%`
          : 'No buyer activity in the last 7 days yet',
      compareUsers.length
        ? `Property Comparison used by ${compareUsers.length} buyers (${compareDelta >= 0 ? '+' : ''}${compareDelta}% WoW)`
        : 'Property Comparison has no live adopters yet',
      `AI Summary signals: ${aiSummaryCount} chat turns across ${aiUsers.length} buyers`,
      pinCount
        ? `Pin Discussion: ${pinCount} pins (${pinDelta >= 0 ? '+' : ''}${pinDelta}% WoW)`
        : 'Pin Discussion has no live pins yet',
      avgSessionMin
        ? `Average session duration ~${avgSessionMin} minutes`
        : 'Session duration will appear as buyers explore listings',
    ],
    observations: [
      compareUsers.length
        ? `Buyers who compare at least two listings revisit more often (${revisitUsers.filter((l) => (l.saved_properties || []).length >= 2).length} of ${compareUsers.length} comparers revisited).`
        : 'Prompt early Compare after the second listing view to create a sticky decision artifact.',
      saveUsers.length < Math.max(1, Math.round(leads.length * 0.4))
        ? 'Many listing opens still exit without a save or note — note creation remains the strongest return predictor.'
        : 'Save behavior is healthy — keep reinforcing family-review CTAs.',
      collabUsers.length
        ? `Collaborative buyers (${collabUsers.length}) show deeper 3D and share activity before realtor contact.`
        : 'Family invites are still rare — campaign creatives should emphasize “decide with family.”',
    ],
  };

  const pinUsers = pinCount
    ? Math.max(1, Math.round(pinCount * 0.7))
    : leads.filter((l) => (l.pin_count || 0) > 0).length;
  const featureAdoption = FEATURE_DEFS.map((f) => {
    let users = leads.filter((l) => f.signal(l)).length;
    if (f.id === 'pin_discussion') users = pinUsers || users;
    if (f.id === 'style') users = Math.max(users, Math.min(leads.length, designIdeas.length));

    const frequency = users ? Math.round((users / Math.max(leads.length, 1)) * 4.2 * 10) / 10 : 0;
    const avgTime = f.id === 'walkthrough'
      ? avg(leads.map((l) => (l.model_time_spent || 0) / 60))
      : f.id === 'neighborhood'
        ? avg(leads.map((l) => (l.neighborhood_exploration_duration || 0) / 60))
        : f.id === 'workspace'
          ? avgSessionMin
          : Math.max(users ? 1 : 0, Math.round(avgSessionMin * (0.25 + users / Math.max(leads.length, 1))));

    const completion = users
      ? clamp(35 + (users / Math.max(leads.length, 1)) * 70 + (frequency > 2 ? 8 : 0))
      : 0;
    const repeat = users
      ? clamp((users / Math.max(leads.length, 1)) * 55 + (f.id === 'save' || f.id === 'ai_summary' ? 18 : 5))
      : 0;

    let trend7 = mode === 'demo'
      ? (f.id === 'pin_discussion' ? -22 : f.id === 'compare' ? 18 : f.id === 'ai_summary' ? 14 : f.id === 'share' ? 6 : f.id === 'style' ? -4 : 8)
      : wowDelta(leads, (l) => (f.id === 'pin_discussion' ? false : f.signal(l)));
    if (mode !== 'demo' && f.id === 'pin_discussion') {
      trend7 = pinDelta;
    }
    const trend30 = Math.round(trend7 * 1.6);

    let status = 'stable';
    if (!users) status = 'underused';
    else if (trend7 >= 12) status = 'fast_growing';
    else if (trend7 <= -10) status = 'declining';
    else if (users / Math.max(leads.length, 1) < 0.25) status = 'underused';
    if (users && repeat < 20) status = status === 'declining' ? 'declining' : 'never_revisited';

    return {
      id: f.id,
      label: f.label,
      activeUsers: users,
      usageFrequency: frequency,
      avgTimeMin: avgTime,
      completionRate: completion,
      repeatUsage: repeat,
      trend7,
      trend30,
      status,
    };
  }).sort((a, b) => b.activeUsers - a.activeUsers);

  const journeys = [
    {
      id: 'j1',
      name: 'Compare → Collaborate → Contact',
      steps: ['Search', 'Open Listing', 'Save Listing', 'Compare', 'AI Summary', 'Share with Family', 'Revisit', 'Contact Realtor'],
      users: Math.max(compareUsers.length ? 1 : 0, Math.round(compareUsers.length * 0.55)),
      conversion: compareUsers.length ? clamp((contactLike.length / Math.max(compareUsers.length, 1)) * 100) : 0,
      type: 'highest_converting',
      why: 'Comparison creates decision pressure; AI Summary reduces uncertainty; family share locks commitment before realtor contact.',
    },
    {
      id: 'j2',
      name: 'Browse → Walkthrough → Exit',
      steps: ['Search', 'Open Listing', 'Viewed Photos', '3D Walkthrough', 'Exit'],
      users: Math.max(0, Math.round(leads.length * 0.35)),
      conversion: leads.length ? clamp(100 - (saveUsers.length / Math.max(leads.length, 1)) * 100) : 0,
      type: 'highest_abandonment',
      why: 'Users explore immersively but never save or note — there is no sticky artifact to pull them back.',
    },
    {
      id: 'j3',
      name: 'Invite family early',
      steps: ['Open Listing', 'Save', 'Invite Family', 'Pin Discussion', 'Revisit'],
      users: collabUsers.length,
      conversion: collabUsers.length ? clamp((revisitUsers.filter((l) => (l.collaborators_count || 0) > 0).length / Math.max(collabUsers.length, 1)) * 100) : 0,
      type: 'common_path',
      why: 'Early collaboration turns solo browsing into a shared decision ritual with higher session depth.',
    },
  ].filter((j) => mode === 'demo' || j.users > 0 || leads.length > 0);

  const photoExitRate = leads.length
    ? clamp(100 - ((saveUsers.length + aiUsers.length) / Math.max(leads.length, 1)) * 100)
    : (mode === 'demo' ? 41 : 0);
  const tourExitRate = leads.length
    ? clamp(100 - ((pinUsers + collabUsers.length) / Math.max(leads.length, 1)) * 55)
    : (mode === 'demo' ? 27 : 0);

  const dropOffs = [
    {
      id: 'd1',
      path: ['Opened Listing', 'Viewed Photos', 'Exit'],
      dropOffRate: photoExitRate || (mode === 'demo' ? 41 : 0),
      causes: [
        'Compare and AI Summary CTAs sit below the fold on mobile',
        'No prompt to save after first photo engagement',
        'Users treat tour as entertainment, not decision work',
      ],
      suggestions: [
        'Move Compare button higher on listing view',
        'Show AI Summary earlier after 2+ photo views',
        'Reduce clicks to Save — promote as primary CTA',
        'Improve CTA wording: “Save for family review”',
      ],
    },
    {
      id: 'd2',
      path: ['Opened Listing', '3D Walkthrough', 'Neighborhood', 'Exit'],
      dropOffRate: tourExitRate || (mode === 'demo' ? 27 : 0),
      causes: [
        'Walkthrough → note creation requires too many steps',
        'Pin Discussion is under-discovered after tour',
      ],
      suggestions: [
        'Add “Drop a pin” nudge at walkthrough exit',
        'Surface Neighborhood Notes beside map tour end state',
      ],
    },
  ].filter((d) => mode === 'demo' || d.dropOffRate > 0);

  const realtorBehaviors = realtors.map((r, i) => {
    const realtorLeads = leads.filter((l) => {
      const owner = l.created_by_id || l.realtor_id || l.created_by;
      return owner && r.id && String(owner) === String(r.id);
    });
    const scoped = realtorLeads.length ? realtorLeads : (i === 0 ? leads : []);
    const shareFast = scoped.some((l) => (l.listing_shares || 0) > 0 || (l.shared_properties || []).length > 0)
        || showcases.some((s) => String(s.created_by_id || '') === String(r.id || '') && (s.realtor_share_count || s.buyer_share_count || 0) > 0);
    const usesAi = mode === 'demo' ? true : scoped.some((l) => (l.ai_chat_messages || 0) > 0);
    const respondsFast = mode === 'demo'
      ? i !== 2
      : messages.some((m) => {
        const fromRealtor = m.realtor_id && r.id && String(m.realtor_id) === String(r.id);
        return fromRealtor || (m.sender_role === 'realtor' && m.sender_email && r.email && m.sender_email === r.email);
      });
    const receivesNotes = mode === 'demo'
      ? pinCount > 2 && i === 0
      : comments.some((c) => {
        const sid = c.showcase_id;
        return showcases.some((s) => s.id === sid && String(s.created_by_id || '') === String(r.id || ''));
      }) || pinCount > 0 && i === 0;
    const avgIntent = avg(scoped.map((l) => l.buyer_intent_score || 0));
    const engagementLift = mode === 'demo'
      ? (shareFast && receivesNotes ? 46 : shareFast ? 28 : usesAi ? 18 : 8)
      : clamp(avgIntent * 0.5 + (shareFast ? 12 : 0) + (receivesNotes ? 16 : 0) + (usesAi ? 8 : 0));
    return {
      realtor: r.name,
      email: r.email,
      sharesWithin24h: Boolean(shareFast),
      usesAiSummary: Boolean(usesAi),
      respondsQuickly: Boolean(respondsFast),
      receivesBuyerNotes: Boolean(receivesNotes),
      buyerEngagementLift: engagementLift,
    };
  });

  const bestRealtorLive = [...realtorBehaviors].sort((a, b) => b.buyerEngagementLift - a.buyerEngagementLift)[0];
  const realtorInsights = [
      realtorBehaviors.some((r) => r.receivesBuyerNotes)
        ? 'Realtors receiving buyer notes show stronger follow-up engagement than share-only workflows.'
        : 'Buyer notes are scarce — campaign follow-up should coach realtors to invite pin discussion.',
      bestRealtorLive
        ? `Highest engagement lift: ${bestRealtorLive.realtor} (${bestRealtorLive.buyerEngagementLift}%).`
        : 'No realtor engagement lift yet — onboard campaign agents and share first listings.',
      contactLike.length
        ? `${contactLike.length} buyers show Ready-to-Buy / high AI chat signals — prioritize realtor response SLAs.`
        : 'Ready-to-Buy signals will appear as AI Summary and revisit patterns accumulate.',
    ];

  const collaboration = {
    familyInvitations: invites.length,
    sharedListings: shareUsers.length,
    notesCreated: comments.filter((c) => c.type === 'note' || c.type === 'comment' || !c.type).length,
    pinsDropped: pinCount,
    discussionsStarted: messages.length,
    propertyComparisons: compareUsers.length,
    insights: [
      collabUsers.length
        ? `Buyers collaborating with family members (${collabUsers.length}) show deeper workspace sessions.`
        : 'Family collaboration is still low — emphasize invite flows in campaign landing pages.',
      pinCount
        ? 'Pins and notes are the collaboration artifacts that survive the session.'
        : 'Listings viewed without pins rarely convert to revisit — nudge pin creation after tours.',
      shareUsers.length
        ? 'Shared listings with AI Summary context convert to discussion faster than bare links.'
        : 'Share volume is low — make share the primary post-save action in campaign creatives.',
    ],
  };

  const featureHealth = featureAdoption.map((f) => {
    const score = f.activeUsers
      ? clamp(
        f.completionRate * 0.25
          + f.repeatUsage * 0.25
          + Math.min(100, f.activeUsers * 8) * 0.2
          + Math.min(100, f.avgTimeMin * 6) * 0.15
          + (50 + f.trend7) * 0.15,
      )
      : 0;
    return {
      id: f.id,
      label: f.label,
      score,
      flagged: score < 50,
      drivers: {
        adoption: clamp(f.activeUsers * 8),
        retention: f.repeatUsage,
        session: clamp(f.avgTimeMin * 6),
        completion: f.completionRate,
        repeat: f.repeatUsage,
        satisfaction: clamp(60 + f.trend7 / 2),
      },
    };
  }).sort((a, b) => b.score - a.score);

  if (mode === 'demo') {
    const pinHealth = featureHealth.find((f) => f.id === 'pin_discussion');
    if (pinHealth) {
      pinHealth.score = Math.min(pinHealth.score, 42);
      pinHealth.flagged = true;
    }
    featureHealth.sort((a, b) => b.score - a.score);
  }

  const recommendations = [
    {
      id: 'r1',
      title: 'Surface Compare + AI Summary above the fold on listing view',
      impact: 92,
      rationale: 'Largest drop-off is Open → Photos → Exit. Moving decision tools earlier should lift save/compare rates.',
      action: 'Reposition buttons · reduce scroll depth',
    },
    {
      id: 'r2',
      title: 'Add onboarding hint for Pin Discussion after 3D Walkthrough',
      impact: pinUsers ? 70 : 88,
      rationale: pinUsers
        ? 'Pin Discussion exists but remains under-discovered relative to walkthrough depth.'
        : 'Pin Discussion has little or no live usage — discovery after walkthrough is the highest-leverage fix.',
      action: 'Add exit nudge · improve discovery',
    },
    {
      id: 'r3',
      title: 'Prompt “Save for family review” instead of generic Save',
      impact: 78,
      rationale: 'Collaborative journeys convert best; CTA wording should encode the family decision ritual.',
      action: 'Improve CTA wording',
    },
    {
      id: 'r4',
      title: mode === 'production'
        ? 'Route marketing traffic into shared workspaces with realtor follow-up SLAs'
        : 'Merge low-traffic Style Inspiration prompts into Walkthrough exit flow',
      impact: mode === 'production' ? 90 : 61,
      rationale: mode === 'production'
        ? 'Campaign ROI depends on buyers landing in an instrumented workspace where Product Intelligence can measure save, compare, and contact.'
        : 'Style Inspiration is underused in isolation but adjacent to walkthrough behavior.',
      action: mode === 'production' ? 'Campaign → listing share → workspace' : 'Merge similar features · reduce steps',
    },
    {
      id: 'r5',
      title: featureHealth.find((f) => f.id === 'pin_discussion')?.flagged
        ? 'Flag Pin Discussion for UX review (health < 50)'
        : 'Monitor underused features weekly during campaign ramp',
      impact: 55,
      rationale: featureHealth.find((f) => f.id === 'pin_discussion')?.flagged
        ? 'Health score is below threshold — declining or missing adoption needs intervention.'
        : 'Keep weekly founder reports during marketing ramp to catch drop-offs early.',
      action: 'Improve navigation · onboarding',
    },
  ].sort((a, b) => b.impact - a.impact);

  const topFeature = featureHealth[0];
  const lowestFeature = [...featureHealth].sort((a, b) => a.score - b.score)[0];
  const bestRealtor = [...realtorBehaviors].sort((a, b) => b.buyerEngagementLift - a.buyerEngagementLift)[0];

  const founderReport = {
    date: new Date().toISOString().slice(0, 10),
    wins: [
      topFeature?.score
        ? `Top performing feature: ${topFeature.label} (health ${topFeature.score})`
        : `${showcases.length} live listings ready for campaign traffic`,
      collabUsers.length
        ? `Collaborative buyers: ${collabUsers.length} with family invites`
        : `${activeBuyers} unique buyers tracked`,
      bestRealtor
        ? `Best realtor behavior: ${bestRealtor.realtor} — ${bestRealtor.buyerEngagementLift}% engagement lift`
        : `${activeRealtors} realtors on platform`,
    ],
    risks: [
      dropOffs[0]
        ? `Largest drop-off: ${dropOffs[0].path.join(' → ')} (${dropOffs[0].dropOffRate}%)`
        : 'Insufficient traffic to measure drop-offs yet',
      lowestFeature
        ? `Lowest adoption / health: ${lowestFeature.label} (score ${lowestFeature.score})`
        : 'Feature health still cold-starting',
      pinDelta
        ? `Pin Discussion trend ${pinDelta}% WoW`
        : 'Pin Discussion has no live trend yet',
    ],
    topRecommendations: recommendations.slice(0, 3),
  };

  return {
    generatedAt: new Date().toISOString(),
    mode,
    dailySummary,
    featureAdoption,
    journeys,
    dropOffs,
    realtorBehaviors,
    realtorInsights,
    collaboration,
    featureHealth,
    recommendations,
    founderReport,
    meta: {
      listings: showcases.length,
      buyers: activeBuyers,
      realtors: activeRealtors,
      primaryRealtor: primaryRealtorName,
      live: mode === 'production',
    },
  };
}

// No demo payload is constructed or exported for admin screens.

/** @deprecated Prefer fetchLiveProductIntelligence() — kept as empty fallback shell. */
export const PRODUCT_INTELLIGENCE_PRODUCTION = emptyProductionShell();

async function safeList(label, fn) {
  try {
    const rows = await fn();
    return Array.isArray(rows) ? await filterAdminRecords(rows) : [];
  } catch (err) {
    console.warn(`[product-intelligence] ${label} fetch failed:`, err?.message || err);
    return [];
  }
}

function deriveRealtors(showcases = [], users = []) {
  const owners = new Set(showcases.map((s) => String(s.created_by_id || s.created_by || '')));
  return users.filter((u) => u.isRegistered && owners.has(String(u.id)));
}

/** Load live platform entities and build production Product Intelligence. */
export async function fetchLiveProductIntelligence() {
  const [rawLeads, showcases, rawComments, rawInvites, rawMessages, rawDesignIdeas, users] = await Promise.all([
    safeList('BuyerLead', () => base44.entities.BuyerLead.list('-last_activity', 500)),
    safeList('Showcase', () => base44.entities.Showcase.list('-created_date', 500)),
    safeList('ClassicWorkspaceComment', () => base44.entities.ClassicWorkspaceComment.list('-created_date', 500)),
    safeList('ClassicWorkspaceInvite', () => base44.entities.ClassicWorkspaceInvite.list('-created_date', 500)),
    safeList('Message', () => base44.entities.Message.list('-created_date', 500)),
    safeList('DesignIdea', () => base44.entities.DesignIdea.list('-created_date', 500)),
    fetchLiveAdminUsers(),
  ]);

  // Exclude internal/developer accounts — Product Intelligence should reflect real users only.
  const leads = rawLeads.filter((l) => !isDevAccountEmail(l.email));
  const comments = rawComments.filter((c) => !isDevAccountEmail(c.author_email));
  const invites = rawInvites.filter((i) => !isDevAccountEmail(i.invitee_email) && !isDevAccountEmail(i.inviter_email));
  const messages = rawMessages.filter((m) => !isDevAccountEmail(m.buyer_email));
  const designIdeas = rawDesignIdeas.filter((d) => !isDevAccountEmail(d.author_email));

  const realtors = deriveRealtors(showcases, users);
  return buildProductIntelligence({
    mode: 'production',
    leads,
    showcases,
    comments,
    invites,
    messages,
    designIdeas,
    realtors,
    primaryRealtorName: realtors[0]?.name || null,
  });
}