import { toast } from '@/components/ui/use-toast';
import { openHouseAlbumUrl, photoHashSection } from '@/lib/openHouseNavigation';

/**
 * Deep link to a specific photo/video inside a private album.
 * The album token grants the receiver view access; the hash opens the lightbox
 * on that exact item. `?shared=1` marks the session as a receiver so the app
 * knows to enforce the mandatory phone gate after they reply.
 */
export function buildPhotoShareUrl(token, albumToken, photo) {
  if (!token || !albumToken || !photo?.id) return null;
  const base = openHouseAlbumUrl(token, albumToken);
  if (!base) return null;
  const section = photoHashSection(photo) || 'album';
  return `${base}?shared=1#photo/${section}/${encodeURIComponent(String(photo.id))}`;
}

/** Deep link to a whole private album (receiver lands on the album page). */
export function buildAlbumShareUrl(token, albumToken) {
  if (!token || !albumToken) return null;
  return `${openHouseAlbumUrl(token, albumToken)}?shared=1`;
}

/** Native share with clipboard fallback. */
export async function shareLink(url, { title, text } = {}) {
  if (!url) return;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: title || 'Open house', text: text || 'Share this link', url });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return; // user cancelled the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast({ title: 'Link copied', description: 'Paste it anywhere to share with your network.' });
  } catch {
    toast({ title: 'Share this link', description: url });
  }
}
/** Copy text to the clipboard with a calm confirmation. Returns true on success. */
export async function copyText(text, { title = 'Copied', description } = {}) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    toast({ title, description });
    return true;
  } catch {
    toast({ title: 'Copy this text', description: text.slice(0, 200) });
    return false;
  }
}

/** Native share of plain text with clipboard fallback. */
export async function shareText(text, { title } = {}) {
  if (!text) return;
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: title || 'Open house notes', text });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  await copyText(text, { title: 'Notes copied', description: 'Paste them anywhere to share.' });
}
