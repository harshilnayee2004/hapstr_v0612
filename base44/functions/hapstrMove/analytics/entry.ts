import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

const FUNNEL_STAGES = [
  'started_at',
  'step1_completed_at',
  'step2_completed_at',
  'move_gap_viewed_at',
  'strategies_selected_at',
  'homes_viewed_at',
  'home_saved_at',
  'move_intent_at',
  'contact_submitted_at',
];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const sessions = await base44.asServiceRole.entities.HapstrMoveSession.list('-created_date', 1000);
    const events = await base44.asServiceRole.entities.HapstrMoveListingEvent.list('-created_date', 2000);

    const funnel = { visitors: sessions.length };
    FUNNEL_STAGES.forEach((stage) => {
      funnel[stage] = sessions.filter((s) => s[stage]).length;
    });

    const strategyCounts = {};
    const intentByStrategy = {};
    let intentTotals = { no: 0, maybe: 0, yes: 0 };

    sessions.forEach((s) => {
      const strats = s.selected_strategies || [];
      strats.forEach((st) => {
        strategyCounts[st] = (strategyCounts[st] || 0) + 1;
        if (s.move_intent) {
          intentByStrategy[st] = intentByStrategy[st] || { no: 0, maybe: 0, yes: 0 };
          intentByStrategy[st][s.move_intent] = (intentByStrategy[st][s.move_intent] || 0) + 1;
        }
      });
      if (s.move_intent) intentTotals[s.move_intent] = (intentTotals[s.move_intent] || 0) + 1;
    });

    const listingStats = {};
    events.forEach((e) => {
      listingStats[e.listing_id] = listingStats[e.listing_id] || { impressions: 0, clicks: 0, saves: 0, interested: 0 };
      const bucket = listingStats[e.listing_id];
      if (e.event_type === 'listing_impression' || e.event_type === 'listing_viewed') bucket.impressions++;
      if (e.event_type === 'listing_clicked') bucket.clicks++;
      if (e.event_type === 'listing_saved') bucket.saves++;
      if (e.event_type === 'listing_interested' || e.event_type === 'listing_maybe') bucket.interested++;
    });

    return Response.json({
      totalSessions: sessions.length,
      funnel,
      strategyCounts,
      intentByStrategy,
      intentTotals,
      listingStats,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}