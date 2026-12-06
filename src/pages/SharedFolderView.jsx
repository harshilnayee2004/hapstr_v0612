import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { listAlbumPhotos } from '@/lib/openHouseApi';
import { folderDisplayTitle, summarizeFolderRows } from '@/lib/folderShare';

/**
 * Read-only view of a tour folder for anyone holding the folder link (album access token).
 * It only reads: no uploads, comments, visibility changes or realtor publishing.
 */
export default function SharedFolderView() {
  const { albumToken } = useParams();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true });
    listAlbumPhotos(albumToken, { limit: 200 })
      .then((data) => { if (!cancelled) setState({ album: data.album, rows: data.photos || [] }); })
      .catch(() => { if (!cancelled) setState({ error: 'This folder link is not available. Ask the sender for a new one.' }); });
    return () => { cancelled = true; };
  }, [albumToken]);

  const { album, rows = [] } = state;
  const { photoCount, videoCount, notes } = summarizeFolderRows(rows);
  const media = rows.filter((row) => row.image_url);
  const noteRows = rows.filter((row) => !row.image_url && String(row.caption || '').trim());
  const title = folderDisplayTitle(album?.title) || 'Open house folder';

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#1A1A2E]">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 pt-6">
        <HapstrLogo height={26} variant="ink" />
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6F6A63]">
          <Lock className="h-3.5 w-3.5" />View only
        </span>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-16 pt-8">
        {state.loading ? (
          <div className="flex justify-center py-24" role="status" aria-label="Loading folder">
            <Loader2 className="h-6 w-6 animate-spin text-[#6F6A63]" />
          </div>
        ) : state.error ? (
          <p role="alert" className="rounded-2xl border border-[#E4DCD2] bg-white px-5 py-8 text-center text-sm text-[#6F6A63]">{state.error}</p>
        ) : (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6F6A63]">Shared folder</p>
            <h1 className="mt-1.5 break-words text-2xl font-semibold leading-tight tracking-tight">{title}</h1>
            <p className="mt-2 text-sm text-[#6F6A63]">
              {[`${photoCount} photo${photoCount === 1 ? '' : 's'}`,
                videoCount ? `${videoCount} video${videoCount === 1 ? '' : 's'}` : null,
                `${notes.length} note${notes.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
            </p>

            {noteRows.length ? (
              <section className="mt-6 space-y-2.5" aria-label="Notes">
                {noteRows.map((row) => (
                  <p key={row.id} className="whitespace-pre-wrap break-words rounded-2xl border border-[#E4DCD2] bg-white px-4 py-3 text-sm leading-relaxed">{row.caption}</p>
                ))}
              </section>
            ) : null}

            {media.length ? (
              <section className="mt-6 columns-2 gap-3 space-y-3 sm:columns-3" aria-label="Photos and videos">
                {media.map((row) => (
                  <div key={row.id} className="break-inside-avoid overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white">
                    {row.media_type === 'video' ? (
                      <video src={row.image_url} controls preload="metadata" className="w-full" />
                    ) : (
                      <img src={row.image_url} alt={row.caption || 'Open house photo'} loading="lazy" className="w-full" />
                    )}
                  </div>
                ))}
              </section>
            ) : null}

            {!media.length && !noteRows.length ? (
              <p className="mt-8 rounded-2xl border border-dashed border-[#E4DCD2] bg-white px-5 py-10 text-center text-sm text-[#6F6A63]">This folder is empty so far.</p>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
