// Pure helpers for sharing an open-house tour folder (no app imports, safe for node --test).

const DEFAULT_TITLE = 'My private album';
const MAX_NOTES = 20;

/** Read-only page for anyone holding the folder's album token. */
export function sharedFolderPath(albumToken) {
  if (!albumToken) return null;
  return `/shared-folder/${encodeURIComponent(albumToken)}`;
}

export function sharedFolderUrl(origin, albumToken) {
  const path = sharedFolderPath(albumToken);
  if (!path) return null;
  return `${String(origin || '').replace(/\/+$/, '')}${path}`;
}

/** Human title for a folder; empty when it only has the default placeholder name. */
export function folderDisplayTitle(title) {
  const text = String(title || '').trim();
  return !text || text === DEFAULT_TITLE ? '' : text;
}

const isVideo = (row) => row?.media_type === 'video';
const hasMedia = (row) => Boolean(row?.image_url || row?.file_uri);
const isNote = (row) => !hasMedia(row) && !isVideo(row) && Boolean(String(row?.caption || '').trim());

/** Photo, video and note counts for the rows of one folder. */
export function summarizeFolderRows(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  const notes = list
    .filter(isNote)
    .sort((a, b) => new Date(a.created_date || 0) - new Date(b.created_date || 0))
    .map((row) => String(row.caption).trim());
  return {
    photoCount: list.filter((row) => hasMedia(row) && !isVideo(row)).length,
    videoCount: list.filter((row) => isVideo(row)).length,
    notes,
  };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Clean plain-text summary: address, counts, notes and the folder link. */
export function buildFolderNotesText({ title, rows, url } = {}) {
  const { photoCount, videoCount, notes } = summarizeFolderRows(rows);
  const name = folderDisplayTitle(title);
  const counts = [plural(photoCount, 'photo')];
  if (videoCount) counts.push(plural(videoCount, 'video'));
  counts.push(plural(notes.length, 'note'));
  const lines = [name ? `Open house folder: ${name}` : 'Open house folder', counts.join(' · '), ''];
  if (notes.length) {
    lines.push('Notes');
    notes.slice(0, MAX_NOTES).forEach((note, i) => lines.push(`${i + 1}. ${note.replace(/\s*\n\s*/g, ' ')}`));
    if (notes.length > MAX_NOTES) lines.push(`+ ${notes.length - MAX_NOTES} more in the folder`);
  } else {
    lines.push('No written notes yet.');
  }
  if (url) lines.push('', `View the folder: ${url}`);
  return lines.join('\n');
}
