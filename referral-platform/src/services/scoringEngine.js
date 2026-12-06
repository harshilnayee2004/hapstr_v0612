/**
 * Deterministic referral scoring engine.
 * Can be replaced with an LLM-based scorer later without changing callers.
 */

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function scoreFinancing(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('cash') || s.includes('pre-approved')) return 18;
  if (s.includes('pre') || s.includes('approved')) return 15;
  if (s.includes('conventional')) return 12;
  if (s.includes('fha') || s.includes('va')) return 10;
  if (s.includes('exploring') || s.includes('unknown')) return 5;
  return 8;
}

function scoreTimeline(timeline) {
  const t = (timeline || '').toLowerCase();
  if (t.includes('immediate') || t.includes('asap') || t.includes('30')) return 18;
  if (t.includes('60') || t.includes('1-3')) return 14;
  if (t.includes('90') || t.includes('3-6')) return 10;
  if (t.includes('6+') || t.includes('flexible')) return 6;
  return 10;
}

function scoreMotivation(motivation) {
  const m = (motivation || '').toLowerCase();
  if (m.includes('relocat') || m.includes('job') || m.includes('must')) return 16;
  if (m.includes('upsiz') || m.includes('downsiz') || m.includes('family')) return 14;
  if (m.includes('invest')) return 12;
  if (m.includes('explor')) return 6;
  return 10;
}

function scoreValue(value, budget) {
  const v = value || budget || 0;
  if (v >= 1000000) return 16;
  if (v >= 500000) return 14;
  if (v >= 300000) return 12;
  if (v >= 150000) return 10;
  return 6;
}

function scoreCompleteness(input) {
  const fields = ['client_name', 'client_email', 'client_phone', 'address', 'city', 'state', 'timeline', 'motivation', 'financing_status'];
  const filled = fields.filter((f) => input[f] && String(input[f]).trim()).length;
  return Math.round((filled / fields.length) * 20);
}

export function scoreReferral(input) {
  const seed = hashString(JSON.stringify({
    address: input.address,
    client: input.client_email,
    type: input.opportunity_type,
    budget: input.budget,
  }));

  const financing = scoreFinancing(input.financing_status);
  const timeline = scoreTimeline(input.timeline);
  const motivation = scoreMotivation(input.motivation);
  const value = scoreValue(input.estimated_value, input.budget);
  const completeness = scoreCompleteness(input);
  const jitter = (seed % 7) - 3;

  const raw = financing + timeline + motivation + value + completeness + jitter;
  const ai_score = clamp(raw, 1, 100);

  const breakdown = {
    financing: { score: financing, max: 18, label: 'Financing readiness' },
    timeline: { score: timeline, max: 18, label: 'Timeline urgency' },
    motivation: { score: motivation, max: 16, label: 'Client motivation' },
    value: { score: value, max: 16, label: 'Deal value' },
    completeness: { score: completeness, max: 20, label: 'Data completeness' },
  };

  let close_probability = ai_score * 0.85 + (seed % 10);
  close_probability = clamp(Math.round(close_probability), 5, 95);

  let recommended_action = 'Monitor and follow up within 48 hours';
  if (ai_score >= 80) recommended_action = 'Priority match — contact client within 24 hours';
  else if (ai_score >= 65) recommended_action = 'Strong lead — schedule intro call this week';
  else if (ai_score >= 45) recommended_action = 'Moderate potential — qualify financing and timeline';
  else recommended_action = 'Low priority — gather more information before matching';

  return {
    ai_score,
    score_breakdown: JSON.stringify(breakdown),
    close_probability,
    recommended_action,
  };
}
