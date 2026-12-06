import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, StickyNote, XCircle, RotateCcw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { buyerViewUrl } from '@/lib/buyerViewNavigation';
import AISummaryBar from './AISummaryBar';
import {
  buildFamilyFeedbackPayload,
  correctionKey,
  getFamilyGroupFeedback,
  parseSummaryBullets,
  saveFamilyGroupFeedback,
} from '@/lib/buyerInsightFeedback';

function SummaryBulletRow({ text, feedback, onCrossOut, onRestore }) {
  const key = correctionKey('family-bullet', text);
  const correction = feedback.corrections[key];
  const [draftNote, setDraftNote] = useState('');
  const [showForm, setShowForm] = useState(false);

  const submitCorrection = () => {
    const note = draftNote.trim();
    if (!note) return;
    onCrossOut(text, note);
    setDraftNote('');
    setShowForm(false);
  };

  if (correction) {
    return (
      <li className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 space-y-1.5 list-none">
        <div className="flex items-start gap-2">
          <span className="text-slate-400 line-through text-xs leading-relaxed flex-1">{text}</span>
          <button
            type="button"
            onClick={() => onRestore(text)}
            className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>
        </div>
        <p className="text-[11px] text-slate-200 leading-relaxed">
          <span className="font-semibold text-amber-300">Correction: </span>
          {correction.note}
        </p>
      </li>
    );
  }

  return (
    <li className="list-none space-y-2">
      <div className="group flex items-start gap-2">
        <span className="text-primary mt-1.5 text-[8px]">●</span>
        <span className="text-xs text-slate-100 leading-relaxed flex-1">{text}</span>
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 text-[10px] font-medium text-muted-foreground hover:text-amber-400 flex items-center gap-1 shrink-0 transition-opacity"
          >
            <XCircle className="w-3.5 h-3.5" />
            Incorrect
          </button>
        )}
      </div>
      {showForm && (
        <div className="ml-4 rounded-lg border border-white/10 bg-[#0c1220] p-3 space-y-2">
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
            Provide the correct information
          </p>
          <textarea
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="What should this bullet say instead? Be specific…"
            rows={2}
            className="w-full px-3 py-2 text-xs bg-[#0c1220] border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            autoFocus
          />
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => { setShowForm(false); setDraftNote(''); }}
              className="px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitCorrection}
              disabled={!draftNote.trim()}
              className="px-3 py-1 text-[11px] font-semibold rounded-lg bg-primary text-white disabled:opacity-40"
            >
              Save correction
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function FamilyGroupSummaryCard({
  bullets,
  loading,
  familyGroupId,
  showcaseId,
  showcase,
  primaryLead,
  isDemo = false,
  notesOnly = false,
}) {
  const [feedback, setFeedback] = useState(() =>
    getFamilyGroupFeedback(familyGroupId, showcaseId, primaryLead),
  );
  const [savingNotes, setSavingNotes] = useState(false);
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;

  useEffect(() => {
    setFeedback(getFamilyGroupFeedback(familyGroupId, showcaseId, primaryLead));
  }, [familyGroupId, showcaseId, primaryLead?.id, primaryLead?.listing_insight_feedback]);

  const persistFeedback = useCallback(async (nextFeedback) => {
    setFeedback(nextFeedback);
    saveFamilyGroupFeedback(familyGroupId, showcaseId, nextFeedback);

    if (isDemo || !primaryLead?.id) return;

    try {
      const payload = buildFamilyFeedbackPayload(primaryLead, showcaseId, nextFeedback);
      await base44.entities.BuyerLead.update(primaryLead.id, {
        listing_insight_feedback: JSON.stringify(payload),
      });
    } catch (err) {
      console.error('Failed to save family feedback:', err);
      toast({
        title: 'Could not save feedback',
        description: 'Your notes are kept for this session only.',
        variant: 'destructive',
      });
    }
  }, [familyGroupId, showcaseId, primaryLead, isDemo]);

  const handleCrossOut = (text, note) => {
    const key = correctionKey('family-bullet', text);
    persistFeedback({
      ...feedback,
      corrections: {
        ...feedback.corrections,
        [key]: { note, correctedAt: new Date().toISOString() },
      },
    });
    toast({ title: 'Summary updated', description: 'Your correction has been recorded.' });
  };

  const handleRestore = (text) => {
    const key = correctionKey('family-bullet', text);
    const next = { ...feedback.corrections };
    delete next[key];
    persistFeedback({ ...feedback, corrections: next });
  };

  const handleNotesBlur = async () => {
    setSavingNotes(true);
    await persistFeedback(feedbackRef.current);
    setSavingNotes(false);
  };

  const displayBullets = bullets.length > 0 ? bullets : ['No summary available yet.'];
  const workspaceUrl = buyerViewUrl(showcase?.share_token, { preview: true });

  if (notesOnly) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0c1220] p-3">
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
          placeholder="Notes on this family group's decision process…"
          rows={3}
          className="w-full px-3 py-2 text-xs bg-[#0c1220] border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-[#10182b] p-5 shadow-lg">
      <AISummaryBar
        workspaceUrl={workspaceUrl}
        subtitle={showcase?.title || primaryLead?.property_viewed}
      />

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-400 py-4 mt-5">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          Synthesizing…
        </div>
      ) : (
        <ul className="space-y-2.5 mt-5 mb-5">
          {displayBullets.map((bullet) => (
            <SummaryBulletRow
              key={bullet}
              text={bullet}
              feedback={feedback}
              onCrossOut={handleCrossOut}
              onRestore={handleRestore}
            />
          ))}
        </ul>
      )}

      <div className="rounded-xl border border-white/10 bg-[#0c1220] p-3">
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
          placeholder="Notes on this family group's decision process…"
          rows={3}
          className="w-full px-3 py-2 text-xs bg-[#0c1220] border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
        />
      </div>
    </div>
  );
}