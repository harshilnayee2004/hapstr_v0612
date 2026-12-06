import { FileText } from 'lucide-react';
import { isVoiceOnlyComment, resolveCommentMedia } from '@/lib/messageMedia';
import VoiceMessagePlayer from './VoiceMessagePlayer';

function voiceLabel(comment, media) {
  const text = (comment?.content || '').trim();
  if (text && !isVoiceOnlyComment(comment)) return text;
  const duration = comment?.media_duration_sec;
  return duration ? `Voice message (${formatVoiceDuration(duration)})` : 'Voice message';
}

function formatVoiceDuration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MessageMediaDisplay({
  comment,
  className = '',
  imageClassName = 'mt-2 rounded-xl max-h-40 w-full object-cover',
  compact = false,
  variant = 'light',
}) {
  const media = resolveCommentMedia(comment);
  if (!media) return null;

  const { url, type, fileName } = media;

  if (type === 'image') {
    return (
      <a href={url} target="_blank" rel="noreferrer" className={`block ${className}`}>
        <img src={url} alt={fileName || 'Shared photo'} className={imageClassName} />
      </a>
    );
  }

  if (type === 'video') {
    return (
      <video
        src={url}
        controls
        playsInline
        className={`${compact ? 'mt-1.5' : 'mt-2'} rounded-xl max-h-48 w-full bg-black/10 ${className}`}
      />
    );
  }

  if (type === 'audio') {
    return (
      <VoiceMessagePlayer
        src={url}
        durationSec={comment?.media_duration_sec || 0}
        label={voiceLabel(comment, media)}
        variant={variant}
        compact={compact}
        className={`${compact ? 'mt-1.5' : 'mt-2'} ${className}`}
      />
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`${compact ? 'mt-1.5' : 'mt-2'} inline-flex items-center gap-2 rounded-xl border border-black/10 bg-black/[0.03] px-3 py-2 text-xs font-medium hover:bg-black/[0.06] transition-colors ${className}`}
    >
      <FileText className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{fileName || 'Download attachment'}</span>
    </a>
  );
}

export { isVoiceOnlyComment };
