import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import { nextLeadStatus, nextPurchaseReadiness } from '@/lib/leadLifecycle';

const VOICE_INTENT_SCORE_BOOST = 6;
const MAX_VOICE_SAMPLES = 50;

export function buildVoiceIntentContext({ showcase, user, context = 'workspace' }) {
  return {
    showcaseId: showcase?.id,
    userEmail: user?.email,
    userName: user?.full_name,
    context,
  };
}

export function trackVoiceRecordingStarted(context = {}) {
  track('voice_recording_started', context);
}

/**
 * Persist voice message metadata on the buyer lead for AI intent summarization.
 */
export async function recordVoiceMessageSignal({
  showcaseId,
  userEmail,
  userName,
  mediaUrl,
  fileName,
  durationSec = 0,
  context = 'workspace',
}) {
  if (!mediaUrl) return;

  track('voice_message_sent', {
    showcase_id: showcaseId,
    context,
    duration_sec: durationSec,
    buyer_email: userEmail,
  });

  if (!userEmail || showcaseId?.startsWith('demo-showcase')) return;

  const now = new Date().toISOString();

  try {
    // With a listing, only that listing's lead — never credit another listing.
    const leads = showcaseId
      ? await base44.entities.BuyerLead.filter({ email: userEmail, showcase_id: showcaseId })
      : await base44.entities.BuyerLead.filter({ email: userEmail });
    const lead = leads[0];
    if (!lead) return;

    const voiceSamples = Array.isArray(lead.voice_intent_signals)
      ? [...lead.voice_intent_signals]
      : [];

    voiceSamples.push({
      media_url: mediaUrl,
      file_name: fileName || '',
      duration_sec: durationSec,
      showcase_id: showcaseId || lead.showcase_id || '',
      context,
      speaker_name: userName || lead.lead_name || '',
      recorded_at: now,
      ai_processing: 'pending',
    });

    const newScore = Math.min(100, (lead.buyer_intent_score || 50) + VOICE_INTENT_SCORE_BOOST);

    await base44.entities.BuyerLead.update(lead.id, {
      voice_messages_count: (lead.voice_messages_count || 0) + 1,
      voice_intent_signals: voiceSamples.slice(-MAX_VOICE_SAMPLES),
      ai_chat_messages: (lead.ai_chat_messages || 0) + 1,
      buyer_intent_score: newScore,
      last_activity: now,
      // Forward-only lifecycle: never re-open Converted or lower readiness.
      status: nextLeadStatus(lead.status, newScore),
      purchase_readiness: nextPurchaseReadiness(
        lead.purchase_readiness,
        newScore >= 75 ? 'Ready to Buy' : newScore >= 60 ? 'Serious' : null,
      ) || 'Evaluating',
    });
  } catch {
    // Voice intent capture is best-effort and must not block sending.
  }
}
