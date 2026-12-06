import { useState } from 'react';
import { Loader2, Play, Share, Trash2 } from 'lucide-react';
import { shareLink } from '@/lib/openHouseShare';
import InviteTourItemButton from '@/components/openhouse/InviteTourItemButton';

function isVideoMedia(photo) {
  if (photo?.media_type === 'video') return true;
  return /\.(mp4|mov|avi|webm|mkv|m4v|ogg)(\?|$)/i.test(photo?.image_url || '');
}

/**
 * @param {{
 *   photo: object,
 *   canManageVisibility?: boolean,
 *   canDelete?: boolean,
 *   onMakePrivate?: (photo: object) => Promise<void>,
 *   onMakePublic?: (photo: object) => Promise<void>,
 *   onDelete?: (photo: object) => Promise<void>,
 *   onOpen?: (photo: object) => void,
 *   visibility?: 'public' | 'private',
 * }} props
 */
export default function OpenHousePhotoCard({
  photo,
  canDelete = false,
  onDelete,
  onOpen,
  shareUrl = null,
  albumAccessToken = null,
}) {
  const [busy, setBusy] = useState(null);

  const run = async (key, fn, event) => {
    event?.stopPropagation?.();
    event?.preventDefault?.();
    if (!fn || busy) return;
    setBusy(key);
    try {
      await fn(photo);
    } finally {
      setBusy(null);
    }
  };

  const showActions = canDelete;
  const commentCount = Array.isArray(photo?.comments) ? photo.comments.length : 0;

  return (
    <div className="break-inside-avoid group relative overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white">
      <button
        type="button"
        onClick={() => onOpen?.(photo)}
        className="block w-full text-left"
        aria-label="Open photo"
      >
        {photo.image_url ? (
          isVideoMedia(photo) ? (
            <div className="relative w-full">
              <video
                src={photo.image_url}
                className="w-full object-cover"
                preload="metadata"
                muted
                playsInline
              />
              <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="w-10 h-10 rounded-full bg-black/60 flex items-center justify-center">
                  <Play className="w-5 h-5 text-[#1A1A2E] fill-white" />
                </span>
              </span>
            </div>
          ) : (
            <img
              src={photo.image_url}
              alt={photo.caption || 'Open house photo'}
              className="w-full object-cover"
              loading="lazy"
            />
          )
        ) : <p className="whitespace-pre-wrap px-4 pb-5 pt-14 text-sm text-foreground">{photo.caption || 'Note'}</p>}
        {commentCount > 0 ? (
          <span className="absolute top-2 left-2 rounded-full bg-black/60 text-[#1A1A2E] text-[10px] font-semibold px-2 py-0.5">
            {commentCount} note{commentCount === 1 ? '' : 's'}
          </span>
        ) : null}
      </button>

      {albumAccessToken ? (
        <div className="absolute top-2 right-2"><InviteTourItemButton item={photo} albumAccessToken={albumAccessToken} /></div>
      ) : shareUrl ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            shareLink(shareUrl, { title: photo.caption || 'Open house photo' });
          }}
          className="absolute top-2 right-2 inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/60 text-[#1A1A2E] hover:bg-black/80 transition-colors"
          title="Share"
          aria-label="Share this photo"
        >
          <Share className="w-4 h-4" />
        </button>
      ) : null}

      {showActions ? (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1.5 p-2 bg-gradient-to-t from-black/70 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          {canDelete ? (
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={(e) => run('delete', onDelete, e)}
              className="inline-flex items-center gap-1 rounded-full bg-[#1A1A2E] text-[#1A1A2E] px-2.5 py-1 text-[11px] font-semibold disabled:opacity-60"
              title="Delete photo"
            >
              {busy === 'delete' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
              Delete
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}