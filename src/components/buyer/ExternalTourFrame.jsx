import { useEffect, useState } from 'react';
import { ChevronDown, ExternalLink, Globe, Loader2, X } from 'lucide-react';

const STORAGE_KEY = 'hapstr_external_tour_url';

function normalizeUrl(raw) {
  const v = (raw || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v}`;
}

export default function ExternalTourFrame() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  // Restore last-used URL.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setInput(saved);
        setUrl(saved);
        setOpen(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleLoad = () => {
    const next = normalizeUrl(input);
    if (!next) return;
    setUrl(next);
    setFailed(false);
    setLoading(true);
    setOpen(true);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  };

  const handleClear = () => {
    setInput('');
    setUrl('');
    setOpen(false);
    setFailed(false);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  };

  const handleIframeLoad = () => setLoading(false);

  // If the iframe is still loading after 6s, assume the host blocked embedding.
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => {
      setLoading(false);
      setFailed(true);
    }, 6000);
    return () => clearTimeout(t);
  }, [loading]);

  return (
    <div className="border-b border-border/60 bg-card">
      {/* Bar */}
      <div className="flex items-center gap-2 px-3 sm:px-4 py-2">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10">
            <Globe className="w-4 h-4 text-primary" />
          </div>
          <span className="hidden sm:block text-xs font-semibold text-foreground">External 3D Tour</span>
        </div>

        <div className="flex-1 flex items-center gap-2 min-w-0">
          <input
            type="url"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleLoad(); }}
            placeholder="Paste a Zillow / Realtor.com / 3D tour URL..."
            className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-secondary/60 border border-border/60 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <button
            type="button"
            onClick={handleLoad}
            disabled={!input.trim()}
            className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
          >
            Load
          </button>
        </div>

        {url && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors shrink-0"
            title={open ? 'Collapse frame' : 'Expand frame'}
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {/* Frame */}
      {open && url && (
        <div className="relative h-[55vh] sm:h-[60vh] bg-black/5">
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/80">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground">Loading external tour…</p>
            </div>
          )}
          {failed && !loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card p-4 text-center">
              <p className="text-sm font-semibold text-foreground">This site won't allow embedding</p>
              <p className="text-xs text-muted-foreground max-w-md">
                Many portals (Zillow, Realtor.com) block inline 3D tours for security. Open the
                walkthrough in a new tab, then come back to drop pins here.
              </p>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open in new tab
              </a>
              <button
                type="button"
                onClick={handleClear}
                className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Clear
              </button>
            </div>
          )}
          <iframe
            key={url}
            src={url}
            title="External 3D tour"
            className="w-full h-full border-0"
            allow="fullscreen; vr; xr-spatial-tracking; accelerometer; gyroscope"
            onLoad={handleIframeLoad}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
          />
        </div>
      )}
    </div>
  );
}