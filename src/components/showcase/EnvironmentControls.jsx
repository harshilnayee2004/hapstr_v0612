import { useEffect } from 'react';
import {
  Sun, Thermometer, Moon, Sunrise, Sunset, Snowflake, Flower2, Leaf,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const HOUR_LABELS = ['12am', '3am', '6am', '9am', '12pm', '3pm', '6pm', '9pm', '11pm'];

const TEMP_PRESETS = [
  { label: 'Winter', icon: Snowflake, value: 'winter', tempF: 32 },
  { label: 'Spring', icon: Flower2, value: 'spring', tempF: 62 },
  { label: 'Summer', icon: Sun, value: 'summer', tempF: 88 },
  { label: 'Autumn', icon: Leaf, value: 'autumn', tempF: 55 },
];

const TIME_OF_DAY_PRESETS = [
  { label: 'Dawn', hour: 6, icon: Sunrise },
  { label: 'Noon', hour: 12, icon: Sun },
  { label: 'Dusk', hour: 18, icon: Sunset },
  { label: 'Night', hour: 22, icon: Moon },
];

function HourIcon({ hour, className }) {
  if (hour >= 6 && hour < 8) return <Sunrise className={className} />;
  if (hour >= 8 && hour < 17) return <Sun className={className} />;
  if (hour >= 17 && hour < 20) return <Sunset className={className} />;
  return <Moon className={className} />;
}

function getTimeLabel(hour) {
  const h = hour % 12 || 12;
  const ampm = hour < 12 ? 'AM' : 'PM';
  return `${h}:00 ${ampm}`;
}

export function useEnvironmentClock(viewerRef, hour, season) {
  useEffect(() => {
    const viewer = viewerRef?.current;
    if (!viewer || viewer.isDestroyed()) return;

    const applyTime = async () => {
      const Cesium = await import('cesium');
      const seasonDates = {
        winter: { month: 1, day: 15 },
        spring: { month: 4, day: 15 },
        summer: { month: 7, day: 15 },
        autumn: { month: 10, day: 15 },
      };
      const { month, day } = seasonDates[season];
      const iso = `2024-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00Z`;
      viewer.clock.currentTime = Cesium.JulianDate.fromIso8601(iso);
      viewer.scene.globe.enableLighting = true;
    };

    applyTime();
  }, [hour, season, viewerRef]);
}

export function EnvironmentControlsPanel({
  variant = 'dark',
  hour,
  onHourChange,
  season,
  onSeasonChange,
  sunlightMode = false,
  onSunlightModeChange,
}) {
  const isLight = variant === 'light';
  const selectedSeason = TEMP_PRESETS.find((t) => t.value === season);
  const SeasonIcon = selectedSeason?.icon;

  return (
    <div className={cn(
      'backdrop-blur-xl rounded-2xl p-4 w-72 shadow-2xl space-y-4',
      isLight
        ? 'bg-card/95 border border-border/60 text-foreground'
        : 'bg-black/80 border border-white/15 text-white',
    )}
    >
      <div className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-xl border',
        isLight ? 'bg-secondary/50 border-border/60' : 'bg-white/5 border-white/10',
      )}
      >
        <HourIcon hour={hour} className={cn('w-3.5 h-3.5 shrink-0', isLight ? 'text-primary' : 'text-yellow-300')} />
        <span className="text-xs font-semibold">{getTimeLabel(hour)}</span>
        <span className={isLight ? 'text-muted-foreground' : 'text-white/40'}>·</span>
        <Thermometer className={cn('w-3.5 h-3.5 shrink-0', isLight ? 'text-primary' : 'text-blue-300')} />
        <span className="text-xs font-semibold inline-flex items-center gap-1">
          {SeasonIcon ? <SeasonIcon className="w-3.5 h-3.5" /> : null}
          {selectedSeason?.tempF}°F
        </span>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sun className={cn('w-4 h-4', isLight ? 'text-primary' : 'text-yellow-300')} />
          <span className="text-xs font-semibold uppercase tracking-wider">Time of Day</span>
        </div>
        <input
          type="range"
          min={0}
          max={23}
          step={1}
          value={hour}
          onChange={(e) => onHourChange(Number(e.target.value))}
          className="w-full accent-yellow-400 h-2 rounded-full cursor-pointer"
          style={{
            background: `linear-gradient(to right,
              #1e3a5f 0%, #1e3a5f 20%,
              #f97316 25%, #fbbf24 45%,
              #60a5fa 50%, #fbbf24 70%,
              #f97316 75%, #1e3a5f 85%,
              #1e3a5f 100%)`,
          }}
        />
        <div className="flex justify-between mt-1">
          {HOUR_LABELS.map((l) => (
            <span key={l} className={cn('text-[9px]', isLight ? 'text-muted-foreground' : 'text-white/40')}>{l}</span>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5 mt-3">
          {TIME_OF_DAY_PRESETS.map((p) => {
            const PresetIcon = p.icon;
            return (
            <button
              key={p.label}
              type="button"
              onClick={() => onHourChange(p.hour)}
              className={cn(
                'flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-xs transition-all border',
                hour === p.hour
                  ? isLight
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-yellow-400/20 border-yellow-400/40 text-yellow-300'
                  : isLight
                    ? 'bg-secondary/50 border-border/60 text-muted-foreground hover:bg-secondary'
                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10',
              )}
            >
              <PresetIcon className="w-4 h-4" />
              <span className="text-[10px]">{p.label}</span>
            </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <Thermometer className={cn('w-4 h-4', isLight ? 'text-primary' : 'text-blue-300')} />
          <span className="text-xs font-semibold uppercase tracking-wider">Season</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {TEMP_PRESETS.map((p) => {
            const PresetIcon = p.icon;
            return (
            <button
              key={p.value}
              type="button"
              onClick={() => onSeasonChange(p.value)}
              className={cn(
                'flex flex-col items-center gap-0.5 py-2 rounded-lg text-xs transition-all border',
                season === p.value
                  ? isLight
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-blue-400/20 border-blue-400/40 text-blue-200'
                  : isLight
                    ? 'bg-secondary/50 border-border/60 text-muted-foreground hover:bg-secondary'
                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10',
              )}
            >
              <PresetIcon className="w-4 h-4" />
              <span className="text-[10px]">{p.label}</span>
              <span className="text-[9px] opacity-60">{p.tempF}°F</span>
            </button>
            );
          })}
        </div>
      </div>

      {onSunlightModeChange && (
        <label className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer',
          isLight ? 'bg-secondary/50 border-border/60' : 'bg-white/5 border-white/10',
        )}
        >
          <input
            type="checkbox"
            checked={sunlightMode}
            onChange={(e) => onSunlightModeChange(e.target.checked)}
            className={cn('w-4 h-4 rounded cursor-pointer', isLight ? 'accent-primary' : 'accent-yellow-400')}
          />
          <span className={cn('text-xs', isLight ? 'text-muted-foreground' : 'text-white/70')}>
            Show sunlight direction on map
          </span>
        </label>
      )}

      <p className={cn('text-[10px] text-center', isLight ? 'text-muted-foreground' : 'text-white/30')}>
        Simulates sun angle &amp; seasonal atmosphere on the 3D map
      </p>
    </div>
  );
}