import { Loader2, StickyNote } from 'lucide-react';

export default function VideoNotes({ notes, open, draft, onDraftChange, saving, onSave, onCancel }) {
  return (
    <div className="space-y-3">
      {notes.map((note) => (
        <div key={note.id} className="rounded-lg border border-border bg-secondary/40 px-3 py-2">
          <p className="whitespace-pre-wrap text-sm text-foreground">{note.caption}</p>
        </div>
      ))}
      {open ? (
        <form onSubmit={(event) => { event.preventDefault(); onSave(); }} className="space-y-2">
          <textarea
            autoFocus
            aria-label="Video note"
            placeholder="Write a note…"
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            disabled={saving}
            rows={3}
            className="w-full rounded-xl border border-input bg-secondary px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={saving} onClick={onCancel} className="text-sm text-muted-foreground disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={saving || !draft.trim()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <StickyNote className="h-4 w-4" />}
              Save note
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}