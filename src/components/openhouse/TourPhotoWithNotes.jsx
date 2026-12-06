import { StickyNote } from 'lucide-react';
import OpenHousePhotoCard from '@/components/openhouse/OpenHousePhotoCard';
import { toast } from '@/components/ui/use-toast';

export default function TourPhotoWithNotes({ photo, notes = [], canDelete, onDelete, onOpen, onNote, albumAccessToken }) {
  const remove = async (item) => {
    try { await onDelete(item); }
    catch (err) { toast({ title: 'Could not delete photo', description: err?.message || 'Please try again.', variant: 'destructive' }); }
  };
  return (
    <div className="space-y-2">
      <OpenHousePhotoCard photo={photo} visibility="private" canManageVisibility={false} canDelete={canDelete}
        onOpen={onOpen} albumAccessToken={albumAccessToken} onDelete={remove} />
      {notes.length > 0 ? <div className="space-y-1.5">
        {notes.map((note) => <button key={note.id} type="button" onClick={() => onNote(note)}
          className="w-full text-left rounded-xl border border-[#E4DCD2] bg-[#1A1A2E]/5 p-2.5 hover:bg-[#1A1A2E]/10 transition-colors">
          <p className="text-sm text-[#1A1A2E] whitespace-pre-wrap line-clamp-3">{note.caption}</p>
          <p className="text-[11px] text-[#8A847C] mt-1 flex items-center gap-1.5"><StickyNote className="w-3 h-3 text-[#1A1A2E]" />
            {note.buyer_name ? `${note.buyer_name} · ` : ''}{new Date(note.created_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </button>)}
      </div> : null}
    </div>
  );
}