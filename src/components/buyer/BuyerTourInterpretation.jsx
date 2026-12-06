import { useState } from 'react';
import { Brain, Clock, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';

/**
 * On-demand AI interpretation of a buyer's open-house tour.
 * Complements the raw media gallery with a word summary of what the buyer
 * captured. Generation runs server-side as the service role.
 */
export default function BuyerTourInterpretation({ lead, isDemo = false }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  if (!lead?.id) return null;

  const existing = lead.ai_tour_summary || result?.summary || '';
  const interpretedAt = lead.ai_tour_interpreted_at || result?.interpreted_at || '';

  const handleInterpret = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('openhouse/interpretBuyerTour', {
        buyer_lead_id: lead.id,
      });
      const data = res?.data || res;
      if (data?.error) throw new Error(data.error);
      setResult({
        summary: data.summary || '',
        key_priorities: data.key_priorities || [],
        concerns: data.concerns || [],
        interpreted_at: data.interpreted_at,
        photo_count: data.photo_count || 0,
        note_count: data.note_count || 0,
      });
      toast({
        title: 'Tour interpreted',
        description: `Analyzed ${data.photo_count || 0} photos & ${data.note_count || 0} notes in words.`,
      });
    } catch (err) {
      toast({
        title: 'Could not interpret tour',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
          <Brain className="w-3.5 h-3.5" />
          AI Tour Interpretation
        </h3>
        <button
          type="button"
          onClick={handleInterpret}
          disabled={loading || isDemo}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
          title={isDemo ? 'Not available in demo' : existing ? 'Re-run the AI interpretation' : 'Generate the AI interpretation'}
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : existing ? <RefreshCw className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          {existing ? 'Re-interpret' : 'Interpret tour'}
        </button>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3">
        The AI reads this buyer&apos;s tour photos, videos, and notes and summarizes them in words. Raw media is shown above.
      </p>
      {existing ? (
        <div className="space-y-3">
          <p className="text-sm text-foreground leading-relaxed">{existing}</p>
          {interpretedAt ? (
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" /> Interpreted {new Date(interpretedAt).toLocaleString()}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {isDemo ? 'Demo data — interpretation is not available.' : 'No interpretation yet — click "Interpret tour" to generate one.'}
        </p>
      )}
    </div>
  );
}