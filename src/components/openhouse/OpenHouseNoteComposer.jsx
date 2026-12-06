import { useState } from 'react';
import { Loader2, StickyNote, X } from 'lucide-react';
import { createOpenHouseNote } from '@/lib/openHouseApi';
import { toast } from '@/components/ui/use-toast';

export default function OpenHouseNoteComposer({ openHouseId, buyerName, album, onNoteAdded, open, onOpenChange }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const close = () => onOpenChange?.(false);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || !openHouseId) return;
    setSending(true);
    try {
      const note = await createOpenHouseNote(openHouseId, trimmed, {
        album: album?.id ? album : null,
        buyerName,
      });
      setText('');
      onOpenChange?.(false);
      onNoteAdded?.(note);
      toast({ title: 'Note added' });
    } catch (err) {
      toast({ title: 'Could not save note', description: err?.message, variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in-0 duration-200 motion-reduce:animate-none" onClick={close}>
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#E4DCD2] bg-[#FAF7F2] p-6 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[0_24px_60px_-20px_rgba(26,26,46,0.45)] animate-in fade-in-0 slide-in-from-bottom-4 duration-200 ease-out motion-reduce:animate-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-[#1A1A2E] flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-[#1A1A2E]" />
            Quick note
          </h3>
          <button type="button" onClick={close} aria-label="Close note" className="-mr-2 rounded-lg p-2 text-[#6F6A63] transition-colors duration-150 hover:bg-white hover:text-[#1A1A2E]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a note about this home…"
          rows={4}
          className="w-full rounded-xl bg-white border border-[#E4DCD2] px-3 py-2.5 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] transition-colors duration-150 focus:outline-none focus:border-[#1A1A2E]/50 focus:ring-2 focus:ring-[#1A1A2E]/10 resize-none"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !text.trim()}
          className="mt-4 w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold transition duration-200 ease-out active:scale-[0.98] disabled:bg-[#E4DCD2] disabled:text-[#5F5A53] disabled:opacity-100 disabled:active:scale-100 motion-reduce:transition-none"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          Save note
        </button>
      </div>
    </div>
  );
}