import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  AlertTriangle,
  StickyNote,
  XCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { buyerViewUrl } from '@/lib/buyerViewNavigation';
import AISummaryBar from './AISummaryBar';
import PurchaseReadiness from '@/components/buyer/PurchaseReadiness';
import StatusBadge from '../StatusBadge';
import {
  buildLeadFeedbackPayload,
  correctionKey,
  getBuyerInsightFeedback,
  saveBuyerInsightFeedback,
} from '@/lib/buyerInsightFeedback';

const PROFILE_COLORS = {
  'Family-Oriented': 'text-emerald-400 bg-emerald-500/10',
  'Investment-Focused': 'text-yellow-400 bg-yellow-500/10',
  'Young Professional': 'text-blue-400 bg-blue-500/10',
  Retiree: 'text-purple-400 bg-purple-500/10',
  Unknown: 'text-muted-foreground bg-secondary',
};

const READINESS_COLORS = {
  Browsing: 'text-gray-400',
  Evaluating: 'text-yellow-400',
  Serious: 'text-orange-400',
  'Ready to Buy': 'text-emerald-400',
};

export function BuyerProfileBadges({ lead, className = '' }) {
  if (!lead) return null;

  const profileClass = PROFILE_COLORS[lead.buyer_profile_type] || PROFILE_COLORS.Unknown;
  const readinessClass = READINESS_COLORS[lead.purchase_readiness] || 'text-muted-foreground';

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${profileClass}`}>
        {lead.buyer_profile_type || 'Unknown Profile'}
      </span>
      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full bg-secondary/80 ${readinessClass}`}>
        {lead.purchase_readiness || 'Browsing'}
      </span>
      <StatusBadge status={lead.status} />
      {lead.ai_budget_signal && (
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium border border-primary/20">
          Budget · {lead.ai_budget_signal}
        </span>
      )}
    </div>
  );
}

function InsightRow({ type, text, icon: Icon, iconClass, feedback, onCrossOut, onRestore }) {
  const key = correctionKey(type, text);
  const correction = feedback.corrections[key];
  const [draftNote, setDraftNote] = useState('');
  const [showForm, setShowForm] = useState(false);

  const submitCorrection = () => {
    const note = draftNote.trim();
    if (!note) return;
    onCrossOut(type, text, note);
    setDraftNote('');
    setShowForm(false);
  };

  if (correction) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 space-y-1.5">
        <div className="flex items-start gap-2">
          <Icon className={`w-4 h-4 shrink-0 mt-0.5 opacity-40 ${iconClass}`} />
          <p className="text-sm text-slate-400 line-through flex-1">{text}</p>
          <button
            type="button"
            onClick={() => onRestore(type, text)}
            className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 shrink-0"
            title="Restore AI insight"
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>
        </div>
        <p className="text-[11px] text-slate-200 pl-6 leading-relaxed">
          <span className="font-semibold text-amber-300">Realtor correction: </span>
          {correction.note}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="group flex items-start gap-2 text-sm text-slate-100">
        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconClass}`} />
        <span className="flex-1 leading-relaxed">{text}</span>
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 text-[10px] font-medium text-slate-400 hover:text-amber-300 flex items-center gap-1 transition-opacity shrink-0"
          >
            <XCircle className="w-3.5 h-3.5" />
            Incorrect
          </button>
        )}
      </div>
      {showForm && (
        <div className="ml-6 rounded-lg border border-white/10 bg-[#0c1220] p-3 space-y-2">
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
            Why is this incorrect?
          </p>
          <textarea
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="Explain what's wrong and provide the correct information…"
            rows={3}
            className="w-full px-3 py-2 text-xs bg-[#0c1220] border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            autoFocus
          />
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => { setShowForm(false); setDraftNote(''); }}
              className="px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitCorrection}
              disabled={!draftNote.trim()}
              className="px-3 py-1 text-[11px] font-semibold rounded-lg bg-primary text-white disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Mark incorrect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BuyerSummaryCard({
  lead,
  showcase,
  listingCount = 1,
  readinessClassName = '',
  isDemo = false,
}) {
  const showcaseId = showcase?.id || lead?.showcase_id;
  const priorities = (lead.ai_key_priorities || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const concerns = (lead.ai_concerns || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  const workspaceUrl = buyerViewUrl(showcase?.share_token, { preview: true });

  const [feedback, setFeedback] = useState(() =>
    getBuyerInsightFeedback(lead.id, showcaseId, lead),
  );
  const [savingNotes, setSavingNotes] = useState(false);
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;

  useEffect(() => {
    setFeedback(getBuyerInsightFeedback(lead.id, showcaseId, lead));
  }, [lead.id, showcaseId, lead.listing_insight_feedback]);

  const persistFeedback = useCallback(async (nextFeedback) => {
    setFeedback(nextFeedback);
    saveBuyerInsightFeedback(lead.id, showcaseId, nextFeedback);

    if (isDemo) return;

    try {
      const payload = buildLeadFeedbackPayload(lead, showcaseId, nextFeedback);
      await base44.entities.BuyerLead.update(lead.id, {
        listing_insight_feedback: JSON.stringify(payload),
      });
    } catch (err) {
      console.error('Failed to save insight feedback:', err);
      toast({
        title: 'Could not save feedback',
        description: 'Your notes are kept for this session only.',
        variant: 'destructive',
      });
    }
  }, [isDemo, lead, showcaseId]);

  const handleCrossOut = (type, text, note) => {
    const key = correctionKey(type, text);
    persistFeedback({
      ...feedback,
      corrections: {
        ...feedback.corrections,
        [key]: { note, correctedAt: new Date().toISOString() },
      },
    });
    toast({ title: 'Insight marked incorrect', description: 'Your correction has been recorded.' });
  };

  const handleRestore = (type, text) => {
    const key = correctionKey(type, text);
    const next = { ...feedback.corrections };
    delete next[key];
    persistFeedback({ ...feedback, corrections: next });
  };

  const handleNotesBlur = async () => {
    setSavingNotes(true);
    await persistFeedback(feedbackRef.current);
    setSavingNotes(false);
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-[#10182b] p-5 shadow-lg">
      <AISummaryBar
        workspaceUrl={workspaceUrl}
        subtitle={showcase?.title || lead.property_viewed}
      />

      {priorities.length > 0 && (
        <div className="mb-5 mt-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 mb-2">
            Top Priorities
          </p>
          <div className="space-y-2">
            {priorities.map((p) => (
              <InsightRow
                key={p}
                type="priority"
                text={p}
                icon={Check}
                iconClass="text-emerald-400"
                feedback={feedback}
                onCrossOut={handleCrossOut}
                onRestore={handleRestore}
              />
            ))}
          </div>
        </div>
      )}

      {concerns.length > 0 && (
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-2">
            Concerns
          </p>
          <div className="space-y-2">
            {concerns.map((c) => (
              <InsightRow
                key={c}
                type="concern"
                text={c}
                icon={AlertTriangle}
                iconClass="text-amber-400"
                feedback={feedback}
                onCrossOut={handleCrossOut}
                onRestore={handleRestore}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#0c1220] p-3 mb-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
            <StickyNote className="w-3.5 h-3.5" />
            Realtor Notes
          </p>
          {savingNotes && (
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              Saving…
            </span>
          )}
        </div>
        <textarea
          value={feedback.manualNotes}
          onChange={(e) => setFeedback((prev) => ({ ...prev, manualNotes: e.target.value }))}
          onBlur={handleNotesBlur}
          placeholder="Notes on this buyer's decision process…"
          rows={3}
          className="w-full px-3 py-2 text-xs bg-[#0c1220] border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
        />
      </div>

      <PurchaseReadiness lead={lead} className={readinessClassName} />
    </div>
  );
}