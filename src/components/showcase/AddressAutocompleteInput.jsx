import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { formatDistanceForUnit, searchAddresses, searchListingAddresses } from '@/lib/addressSearch';

function highlightMatch(text, query, isLight = false) {
  if (!text || !query) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return text;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + query.length);
  const after = text.slice(idx + query.length);
  return (
    <>
      {before}
      <span className={isLight ? 'text-primary font-bold' : 'text-emerald-300 font-bold'}>{match}</span>
      {after}
    </>
  );
}

export default function AddressAutocompleteInput({
  value,
  onChange,
  onSelect,
  onPick,
  onKeyDown,
  onBlur,
  placeholder = 'Office, school, gym...',
  proximity = null,
  distanceUnit = 'km',
  className = '',
  inputClassName = '',
  theme = 'dark',
  googleOnly = false,
}) {
  const isLight = theme === 'light';
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const wrapRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = (value || '').trim();
    if (q.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    debounceRef.current = window.setTimeout(async () => {
      const searchFn = googleOnly ? searchListingAddresses : searchAddresses;
      const results = await searchFn(q, { proximity, limit: 6 });
      setSuggestions(results);
      setHighlight(0);
      setLoading(false);
      setOpen(results.length > 0);
    }, 280);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, proximity?.lat, proximity?.lng, distanceUnit]);

  const pick = (item) => {
    onChange(item.address);
    onSelect?.(item);
    onPick?.(item);
    setOpen(false);
    setSuggestions([]);
  };

  const handleKeyDown = (event) => {
    if (open && suggestions.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setHighlight((h) => (h + 1) % suggestions.length);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (event.key === 'Enter' && suggestions[highlight]) {
        event.preventDefault();
        pick(suggestions[highlight]);
        return;
      }
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
    }
    onKeyDown?.(event);
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            onSelect?.(null);
            setOpen(true);
          }}
          onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
          onBlur={() => onBlur?.()}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={inputClassName || (isLight
            ? 'w-full min-w-0 rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 pr-9'
            : 'w-full min-w-0 bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none pr-7 py-0.5')}
          autoComplete="off"
          spellCheck={false}
        />
        {loading && (
          <Loader2 className={`absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 animate-spin ${isLight ? 'text-muted-foreground' : 'text-white/40'}`} />
        )}
      </div>

      {open && suggestions.length > 0 && (
        <ul className={`absolute left-0 right-0 top-full mt-1 z-50 max-h-52 overflow-y-auto rounded-xl border shadow-2xl py-1 ${isLight ? 'border-border bg-card' : 'border-white/15 bg-[#0f1528]'}`}>
          {suggestions.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                className={`w-full text-left px-3 py-2.5 flex items-start gap-2 ${index === highlight ? (isLight ? 'bg-primary/10' : 'bg-emerald-500/15') : (isLight ? 'hover:bg-secondary' : 'hover:bg-white/8')}`}
              >
                <MapPin className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isLight ? 'text-primary' : 'text-emerald-400'}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs font-semibold leading-snug break-words ${isLight ? 'text-foreground' : 'text-white'}`}>
                      {highlightMatch(item.label, (value || '').trim(), isLight)}
                    </p>
                    {item.distanceMeters != null && (
                      <span className={`shrink-0 text-[10px] font-bold tabular-nums ${isLight ? 'text-primary' : 'text-emerald-300'}`}>
                        {formatDistanceForUnit(item.distanceMeters, distanceUnit)}
                      </span>
                    )}
                  </div>
                  <p className={`text-[11px] leading-snug break-words mt-0.5 ${isLight ? 'text-muted-foreground' : 'text-white/45'}`}>
                    {highlightMatch(item.address, (value || '').trim(), isLight)}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
