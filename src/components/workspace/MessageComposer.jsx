import { useRef } from 'react';
import {
  Camera, FileUp, Image as ImageIcon, Loader2, Mic, Paperclip, Send, Square, Video, X,
} from 'lucide-react';
import { useMessageMedia } from '@/hooks/useMessageMedia';
import { canSendMessage } from '@/lib/messageMedia';
import VoiceMessagePlayer from '@/components/workspace/VoiceMessagePlayer';
import {
  recordVoiceMessageSignal,
  trackVoiceRecordingStarted,
} from '@/lib/voiceIntentSignals';

const VARIANTS = {
  light: {
    shell: 'bg-secondary border border-border',
    input: 'bg-transparent text-foreground placeholder:text-muted-foreground',
    icon: 'text-muted-foreground hover:text-foreground hover:bg-black/5',
    iconActive: 'bg-primary/15 text-primary',
    recording: 'bg-red-500/10 text-red-500 border-red-500/20',
    preview: 'bg-secondary border border-border text-muted-foreground',
    send: 'bg-primary text-white hover:bg-primary/90',
    sendDisabled: 'disabled:opacity-50',
    voiceLabel: 'text-primary',
  },
  dark: {
    shell: 'bg-[#1A1F2C]/90 border border-white/15',
    input: 'bg-transparent text-white placeholder:text-white/30',
    icon: 'text-white/50 hover:text-white hover:bg-white/10',
    iconActive: 'bg-blue-500/25 text-blue-200',
    recording: 'bg-red-500/20 text-red-200 border-red-500/30',
    preview: 'bg-white/10 border border-white/15 text-white/70',
    send: 'bg-blue-500 hover:bg-blue-400 text-white',
    sendDisabled: 'disabled:opacity-40',
    voiceLabel: 'text-[#ff6ba8]',
  },
};

const DEFAULT_PLACEHOLDER = 'Tap mic to speak, or type a message...';

function formatRecording(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function VoiceMicButton({ media, disabled, sending, multiline, onToggle, styles, calm = false }) {
  const recording = media.isRecording;

  if (calm) {
    return (
      <button
        type="button"
        title={recording ? 'Stop recording' : 'Record a voice message'}
        onClick={onToggle}
        disabled={disabled || sending}
        className={`shrink-0 flex items-center justify-center min-h-11 min-w-11 rounded-xl transition-colors disabled:opacity-50 ${
          multiline ? 'mt-0.5' : ''
        } ${
          recording
            ? 'bg-red-500 text-white'
            : 'text-[#6F6A63] hover:bg-black/5 hover:text-[#14161C]'
        }`}
        aria-label={recording ? 'Stop voice recording' : 'Record voice message'}
      >
        {recording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" strokeWidth={2} />}
      </button>
    );
  }

  return (
    <div className={`relative shrink-0 flex flex-col items-center ${multiline ? 'mt-0.5' : ''}`}>
      {!recording && !disabled && (
        <>
          <span
            className="absolute top-0 left-1/2 -translate-x-1/2 w-11 h-11 rounded-xl bg-primary/50 animate-ping pointer-events-none"
            aria-hidden
          />
          <span
            className="absolute top-0 left-1/2 -translate-x-1/2 w-11 h-11 rounded-xl bg-primary/30 animate-pulse pointer-events-none"
            aria-hidden
          />
        </>
      )}
      <button
        type="button"
        title={recording ? 'Stop recording' : 'Record voice message — faster than typing'}
        onClick={onToggle}
        disabled={disabled || sending}
        className={`relative z-10 flex items-center justify-center w-11 h-11 rounded-xl transition-all disabled:opacity-50 ${
          recording
            ? 'bg-red-500 text-white shadow-lg shadow-red-500/50 scale-105'
            : 'bg-gradient-to-br from-primary via-[#ff4d9d] to-[#d91a72] text-white shadow-lg shadow-primary/45 ring-2 ring-primary/40 hover:scale-105 hover:shadow-primary/60 active:scale-95'
        }`}
        aria-label={recording ? 'Stop voice recording' : 'Record voice message'}
      >
        <Mic className={`w-5 h-5 ${recording ? 'animate-pulse' : ''}`} strokeWidth={2.25} />
      </button>
      {!recording && (
        <span className={`text-[9px] font-bold uppercase tracking-wider mt-1 leading-none ${styles.voiceLabel}`}>
          Voice
        </span>
      )}
    </div>
  );
}

export default function MessageComposer({
  value,
  onChange,
  onSend,
  sending = false,
  disabled = false,
  placeholder = DEFAULT_PLACEHOLDER,
  inputId,
  variant = 'light',
  /** Quiet ink styling for buyer/realtor Messages — no pink Voice CTA. */
  appearance = 'default',
  multiline = false,
  className = '',
  sendLabel,
  media: externalMedia,
  onKeySubmit,
  deferClear = false,
  intentContext = null,
}) {
  const internalMedia = useMessageMedia();
  const media = externalMedia || internalMedia;
  const calm = appearance === 'calm';
  const styles = calm
    ? {
        ...VARIANTS.light,
        shell: 'bg-white border border-[#E4DCD2] shadow-sm',
        input: 'bg-transparent text-[#14161C] placeholder:text-[#8A847C]',
        icon: 'text-[#6F6A63] hover:text-[#14161C] hover:bg-[#F7F3EE]',
        send: 'bg-[#14161C] text-[#F7F3EE] hover:bg-[#2A2A3C]',
        sendDisabled: 'disabled:opacity-40',
        voiceLabel: 'text-[#6F6A63]',
        recording: 'bg-red-500/10 text-red-600 border-red-500/20',
        preview: 'bg-[#F7F3EE] border border-[#E4DCD2] text-[#6F6A63]',
      }
    : (VARIANTS[variant] || VARIANTS.light);
  const showCapture = !calm;

  const fileRef = useRef(null);
  const photoRef = useRef(null);
  const videoRef = useRef(null);

  const ready = canSendMessage(value, media.hasAttachment) && !sending && !disabled;

  const handleSend = async () => {
    if (!ready) return;
    const durationSec = media.pending?.durationSec || 0;
    const mediaFields = await media.upload();

    if (mediaFields.media_type === 'audio' && intentContext) {
      recordVoiceMessageSignal({
        showcaseId: intentContext.showcaseId,
        userEmail: intentContext.userEmail,
        userName: intentContext.userName,
        mediaUrl: mediaFields.media_url,
        fileName: mediaFields.file_name,
        durationSec,
        context: intentContext.context || 'workspace',
      });
    }

    await onSend(value.trim(), mediaFields);
    if (!deferClear) {
      onChange('');
      media.clear();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (!multiline || !event.shiftKey)) {
      event.preventDefault();
      if (onKeySubmit) onKeySubmit();
      else handleSend();
    }
  };

  const toggleRecording = async () => {
    if (media.isRecording) {
      await media.stopRecording();
      return;
    }
    const started = await media.startRecording();
    if (started && intentContext) {
      trackVoiceRecordingStarted({
        showcase_id: intentContext.showcaseId,
        context: intentContext.context || 'workspace',
        buyer_email: intentContext.userEmail,
      });
    }
  };

  const InputTag = multiline ? 'textarea' : 'input';
  const barAlign = multiline ? 'items-start' : 'items-center';

  return (
    <div className={`space-y-2 ${className}`}>
      {media.isRecording && (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium ${styles.recording}`}>
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Recording {formatRecording(media.recordingSeconds)} — tap mic when done
          <button
            type="button"
            onClick={() => media.stopRecording()}
            className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500 text-white text-[11px] font-semibold"
          >
            <Square className="w-3 h-3" />
            Stop
          </button>
        </div>
      )}

      {media.pending && !media.isRecording && (
        <div className={`rounded-xl text-xs ${styles.preview}`}>
          {media.pending.type === 'image' ? (
            <div className="flex items-center gap-2 px-3 py-2">
              <img src={media.pending.previewUrl} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
              <span className="flex-1 truncate">{media.pending.name}</span>
              <button type="button" onClick={media.clear} aria-label="Remove attachment">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : media.pending.type === 'audio' ? (
            <div className="p-2 space-y-2">
              <VoiceMessagePlayer
                src={media.pending.previewUrl}
                durationSec={media.pending.durationSec || 0}
                label={`Voice message${media.pending.durationSec ? ` (${formatRecording(media.pending.durationSec)})` : ''}`}
                variant={variant}
                compact
              />
              <div className="flex justify-end px-1">
                <button
                  type="button"
                  onClick={media.clear}
                  className="inline-flex items-center gap-1 text-[11px] font-medium opacity-70 hover:opacity-100"
                  aria-label="Remove voice message"
                >
                  <X className="w-3 h-3" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2">
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              <span className="flex-1 truncate">{media.pending.name}</span>
              <button type="button" onClick={media.clear} aria-label="Remove attachment">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {calm ? (
        <div className={`flex items-center gap-1 rounded-2xl px-1.5 py-1 ${styles.shell}`}>
          <VoiceMicButton
            media={media}
            disabled={disabled}
            sending={sending}
            multiline={false}
            onToggle={toggleRecording}
            styles={styles}
            calm
          />
          <InputTag
            id={inputId}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled || sending}
            className={`flex-1 min-w-0 text-[15px] leading-[22px] focus:outline-none py-2.5 px-1 ${styles.input}`}
          />
          <button
            type="button"
            title="Attach photo or file"
            onClick={() => fileRef.current?.click()}
            className={`p-2 rounded-lg transition-colors shrink-0 ${styles.icon}`}
            aria-label="Attach"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Take photo"
            onClick={() => photoRef.current?.click()}
            className={`p-2 rounded-lg transition-colors shrink-0 ${styles.icon}`}
            aria-label="Take photo"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={!ready}
            className={`tap44 shrink-0 inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${styles.send} ${styles.sendDisabled}`}
            aria-label={sendLabel || 'Send'}
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      ) : (
      <div className={`flex gap-2 ${barAlign}`}>
        <div className={`flex-1 flex ${barAlign} gap-1.5 rounded-xl px-1.5 py-1.5 ${styles.shell}`}>
          <VoiceMicButton
            media={media}
            disabled={disabled}
            sending={sending}
            multiline={multiline}
            onToggle={toggleRecording}
            styles={styles}
            calm={false}
          />

          <InputTag
            id={inputId}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={multiline ? 2 : undefined}
            disabled={disabled || sending}
            className={`flex-1 min-w-0 text-sm focus:outline-none resize-none py-1.5 px-1 ${styles.input}`}
          />

          <div className={`flex items-center gap-0.5 shrink-0 ${multiline ? 'mt-0.5' : ''}`}>
            <button
              type="button"
              title="Upload file"
              onClick={() => fileRef.current?.click()}
              className={`p-1.5 rounded-lg transition-colors ${styles.icon}`}
            >
              <FileUp className="w-4 h-4" />
            </button>
            {showCapture && (
              <>
                <button
                  type="button"
                  title="Take photo"
                  onClick={() => photoRef.current?.click()}
                  className={`p-1.5 rounded-lg transition-colors ${styles.icon}`}
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Record video"
                  onClick={() => videoRef.current?.click()}
                  className={`p-1.5 rounded-lg transition-colors ${styles.icon}`}
                >
                  <Video className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              title="Choose photo or video"
              onClick={() => fileRef.current?.click()}
              className={`p-1.5 rounded-lg transition-colors ${styles.icon}`}
            >
              <ImageIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSend}
          disabled={!ready}
          className={`shrink-0 px-4 py-2.5 rounded-xl h-[42px] text-xs font-semibold transition-colors flex items-center gap-1.5 self-end ${styles.send} ${styles.sendDisabled}`}
          aria-label={sendLabel || 'Send'}
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          {sendLabel ? <span>{sendLabel}</span> : null}
        </button>
      </div>
      )}

      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.zip"
        onChange={(e) => {
          media.attachFile(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />
      <input
        ref={photoRef}
        type="file"
        className="hidden"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          media.attachFile(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />
      <input
        ref={videoRef}
        type="file"
        className="hidden"
        accept="video/*"
        capture="environment"
        onChange={(e) => {
          media.attachFile(e.target.files?.[0] || null);
          e.target.value = '';
        }}
      />
    </div>
  );
}