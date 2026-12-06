import { base44 } from '@/api/base44Client';

export const MEDIA_TYPES = ['image', 'video', 'audio', 'file'];

export function detectMediaType(file) {
  const type = (file?.type || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  return 'file';
}

export function resolveCommentMedia(comment) {
  const url = comment?.media_url || comment?.image_url || '';
  if (!url) return null;
  const type = comment?.media_type || (comment?.image_url ? 'image' : 'file');
  return {
    url,
    type,
    fileName: comment?.file_name || '',
  };
}

export function buildMediaPayload({ url, type, fileName = '', durationSec = 0 }) {
  if (!url) return {};
  const payload = {
    media_url: url,
    media_type: type,
    file_name: fileName,
  };
  if (type === 'image') payload.image_url = url;
  if (type === 'audio' && durationSec > 0) payload.media_duration_sec = durationSec;
  return payload;
}

export function isVoiceOnlyComment(comment) {
  const media = resolveCommentMedia(comment);
  if (!media || media.type !== 'audio') return false;
  const text = (comment?.content || '').trim();
  return !text || text === 'Sent a voice message' || /^Voice message\b/i.test(text);
}

export async function uploadMessageMedia(file) {
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  return buildMediaPayload({
    url: file_url,
    type: detectMediaType(file),
    fileName: file.name,
  });
}

export function buildLocalMediaPayload(file, objectUrl, durationSec = 0) {
  return buildMediaPayload({
    url: objectUrl,
    type: detectMediaType(file),
    fileName: file.name,
    durationSec,
  });
}

export function canSendMessage(text, hasAttachment) {
  return Boolean(text?.trim() || hasAttachment);
}

export function defaultContentForMedia(type, fileName = '') {
  switch (type) {
    case 'image':
      return 'Shared a photo';
    case 'video':
      return 'Shared a video';
    case 'audio':
      return 'Sent a voice message';
    default:
      return fileName ? `Shared ${fileName}` : 'Shared a file';
  }
}
