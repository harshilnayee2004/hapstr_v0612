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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={close}>
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E4DCD2] bg-[#F6F1EA] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-[#1A1A2E] flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-[#1A1A2E]" />
            Quick note
          </h3>
          <button type="button" onClick={close} className="text-[#8A847C] hover:text-[#1A1A2E]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a note about this home…"
          rows={4}
          className="w-full rounded-xl bg-white border border-[#E4DCD2] px-3 py-2.5 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:border-[#1A1A2E]/40 resize-none"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !text.trim()}
          className="mt-3 w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold disabled:opacity-50"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          Save note
        </button>
      </div>
    </div>
  );
}