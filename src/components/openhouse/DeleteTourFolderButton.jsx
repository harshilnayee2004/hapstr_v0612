import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

export default function DeleteTourFolderButton({ tour, onDelete }) {
  const [deleting, setDeleting] = useState(false);
  const handleDelete = async () => {
    if (!window.confirm('Delete this tour folder and all its notes, photos, and videos? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await onDelete(tour);
      toast({ title: 'Tour folder deleted' });
    } catch (error) {
      toast({ title: 'Could not delete folder', description: error.message, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };
  return (
    <button type="button" onClick={handleDelete} disabled={deleting}
      aria-label={`Delete ${tour.address || tour.title || 'tour folder'}`}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-[#E4DCD2] bg-white text-[#8A847C] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
    >
      {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
    </button>
  );
}