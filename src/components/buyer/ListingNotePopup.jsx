import { useEffect, useState } from 'react';
import { StickyNote, X } from 'lucide-react';

/**
 * Optional note pop-up for a listing the buyer just pasted a link for.
 * Hidden by default — it only opens once a link has landed in the URL field.
 */
export default function ListingNotePopup({ open, initialValue = '', onClose, onSave }) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-border bg-card p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
              <StickyNote className="w-4 h-4 text-primary" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">Add a note</h2>
              <p className="text-xs text-muted-foreground">Optional — what stood out or worried you about this home?</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={4}
          autoFocus
          placeholder="Optional notes: what stood out, concerns, features, vibe..."
          className="mt-4 w-full px-3 py-2.5 text-sm bg-secondary/20 border border-border/60 rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y"
        />

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => onSave(value)}
            className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Save note
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}