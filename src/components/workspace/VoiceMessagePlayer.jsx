import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play } from 'lucide-react';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const VARIANTS = {
  light: {
    shell: 'bg-secondary/80 border border-border/60',
    label: 'text-muted-foreground',
    time: 'text-muted-foreground',
    track: 'bg-border/80',
    fill: 'bg-primary',
    button: 'bg-primary text-white hover:bg-primary/90',
    thumb: 'bg-primary',
  },
  dark: {
    shell: 'bg-white/10 border border-white/15',
    label: 'text-white/70',
    time: 'text-white/50',
    track: 'bg-white/15',
    fill: 'bg-[#ff6ba8]',
    button: 'bg-[#ff6ba8] text-white hover:bg-[#ff4d9d]',
    thumb: 'bg-[#ff6ba8]',
  },
  onPrimary: {
    shell: 'bg-white/15 border border-white/25',
    label: 'text-white/85',
    time: 'text-white/65',
    track: 'bg-white/25',
    fill: 'bg-white',
    button: 'bg-white text-primary hover:bg-white/90',
    thumb: 'bg-white',
  },
};

export default function VoiceMessagePlayer({
  src,
  durationSec = 0,
  label = 'Voice message',
  variant = 'light',
  className = '',
  compact = false,
}) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSec || 0);
  const styles = VARIANTS[variant] || VARIANTS.light;

  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setReady(false);
    setError(false);
    setDuration(durationSec || 0);
  }, [src, durationSec]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const onLoaded = () => {
      setReady(true);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTime = () => setCurrent(audio.currentTime || 0);
    const onEnded = () => {
      setPlaying(false);
      setCurrent(0);
    };
    const onError = () => {
      setError(true);
      setPlaying(false);
    };

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [src]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || error) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setError(true);
      setPlaying(false);
    }
  };

  const handleSeek = (event) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrent(audio.currentTime);
  };

  const progress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  const displayDuration = duration > 0 ? duration : durationSec;

  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl px-3 ${compact ? 'py-2' : 'py-2.5'} ${styles.shell} ${className}`}
    >
      <audio ref={audioRef} src={src} preload="metadata" className="hidden" />

      <button
        type="button"
        onClick={togglePlay}
        disabled={!src || error}
        className={`shrink-0 flex items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
          compact ? 'w-8 h-8' : 'w-9 h-9'
        } ${styles.button}`}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
      >
        {!ready && !error ? (
          <Loader2 className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} animate-spin`} />
        ) : playing ? (
          <Pause className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="currentColor" />
        ) : (
          <Play className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} ml-0.5`} fill="currentColor" />
        )}
      </button>

      <div className="flex-1 min-w-0">
        <p className={`text-xs font-medium truncate ${styles.label}`}>{label}</p>
        <button
          type="button"
          onClick={handleSeek}
          className={`mt-1.5 w-full h-1.5 rounded-full overflow-hidden ${styles.track}`}
          aria-label="Seek voice message"
        >
          <span
            className={`block h-full rounded-full transition-[width] duration-150 ${styles.fill}`}
            style={{ width: `${progress}%` }}
          />
        </button>
      </div>

      <span className={`text-[11px] font-medium tabular-nums shrink-0 ${styles.time}`}>
        {formatTime(playing || current > 0 ? current : displayDuration)}
      </span>
    </div>
  );
}
