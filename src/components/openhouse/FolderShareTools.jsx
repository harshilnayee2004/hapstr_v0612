import { useState } from 'react';
import { Copy, FileText, Loader2, Share2 } from 'lucide-react';
import { listAlbumPhotos } from '@/lib/openHouseApi';
import { buildFolderNotesText, sharedFolderUrl } from '@/lib/folderShare';
import { copyText, shareLink, shareText } from '@/lib/openHouseShare';
import { toast } from '@/components/ui/use-toast';

const TONES = {
  warm: 'border-[#E4DCD2] bg-white text-[#1A1A2E] hover:bg-[#F6F1EA]',
  card: 'border-border bg-card text-foreground hover:bg-secondary/40',
};

/**
 * Copy link / Share / Share notes for one folder. Signed-in users only; guests are sent
 * to the sign-in prompt via onNeedSignIn. The link opens the read-only /shared-folder page.
 */
export default function FolderShareTools({ albumToken, title, isAuthenticated, onNeedSignIn, tone = 'warm' }) {
  const [busy, setBusy] = useState(false);
  if (!albumToken) return null;

  const url = sharedFolderUrl(window.location.origin, albumToken);
  const guard = (fn) => async () => {
    if (!isAuthenticated) { onNeedSignIn?.(); return; }
    await fn();
  };

  const copyLink = guard(() => copyText(url, { title: 'Folder link copied', description: 'Anyone with this link can view the folder.' }));
  const share = guard(() => shareLink(url, { title: title || 'Open house folder', text: 'Take a look at my open house folder' }));
  const shareNotes = guard(async () => {
    setBusy(true);
    try {
      const data = await listAlbumPhotos(albumToken);
      const text = buildFolderNotesText({ title: data?.album?.title || title, rows: data?.photos || [], url });
      await shareText(text, { title: 'Open house notes' });
    } catch (err) {
      toast({ title: 'Could not prepare the notes', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  });

  const button = `inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${TONES[tone] || TONES.warm}`;
  return (
    <div className="flex w-full gap-2" role="group" aria-label="Folder sharing">
      <button type="button" onClick={copyLink} className={button}>
        <Copy className="h-3.5 w-3.5" />Copy link
      </button>
      <button type="button" onClick={share} className={button}>
        <Share2 className="h-3.5 w-3.5" />Share
      </button>
      <button type="button" onClick={shareNotes} disabled={busy} className={button}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}Share notes
      </button>
    </div>
  );
}
