import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, Link2, Loader2, X } from 'lucide-react';

const STORAGE_KEY = 'hapstr_external_tour_url';

function normalizeUrl(raw) {
  const v = (raw || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v}`;
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

/**
 * Page toolbar for the 3D map: `leading` (title block) on the left, `trailing` (e.g. Compare link) and the
 * "Import 3D tour" button on the right. The URL field is tucked away until asked for, and Load stays
 * disabled until something is typed. Loading / embedding logic is unchanged.
 */
export default function ExternalTourFrame({ leading = null, trailing = null }) {
  const [open, setOpen] = useState(false);       // frame visible
  const [fieldOpen, setFieldOpen] = useState(false); // URL field visible
  const [input, setInput] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef(null);
  const fieldId = useId();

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

  useEffect(() => {
    if (fieldOpen) inputRef.current?.focus();
  }, [fieldOpen]);

  const handleLoad = () => {
    const next = normalizeUrl(input);
    if (!next) return;
    setUrl(next);
    setFailed(false);
    setLoading(true);
    setOpen(true);
    setFieldOpen(false);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  };

  const handleClear = () => {
    setInput('');
    setUrl('');
    setOpen(false);
    setFieldOpen(false);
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

  const canLoad = Boolean(input.trim());
  const btn = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3.5 text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2';

  return (
    <div className="shrink-0 border-b border-[#E4DCD2] bg-white">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">{leading}</div>
        <div className="flex shrink-0 items-center gap-2">
          {trailing}
          <button
            type="button"
            onClick={() => setFieldOpen((o) => !o)}
            aria-expanded={fieldOpen}
            aria-controls={fieldId}
            aria-label="Import 3D tour"
            className={`${btn} border border-[#E4DCD2] bg-white text-[#1A1A2E] hover:bg-[#FAF7F2]`}
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>Import 3D tour</span>
            {url && <span className="h-2 w-2 rounded-full bg-[#1A1A2E]" aria-hidden="true" title="A tour is loaded" />}
          </button>
          {url && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4DCD2] bg-white text-[#1A1A2E] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2"
              aria-label={open ? 'Collapse external tour' : 'Expand external tour'}
              title={open ? 'Collapse external tour' : 'Expand external tour'}
            >
              <ChevronDown className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Import field (inline, opens on demand) */}
      {fieldOpen && (
        <div id={fieldId} className="border-t border-[#E4DCD2] bg-[#FAF7F2] px-4 py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              ref={inputRef}
              type="url"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleLoad();
                if (e.key === 'Escape') setFieldOpen(false);
              }}
              aria-label="3D tour link"
              placeholder="Paste a Zillow, Realtor.com or 3D tour link"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#E4DCD2] bg-white px-3 text-[14px] text-[#1A1A2E] placeholder:text-[#6B6776] focus:border-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/20"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleLoad}
                disabled={!canLoad}
                className={`${btn} flex-1 bg-[#1A1A2E] text-white hover:bg-[#2A2A44] disabled:cursor-not-allowed disabled:bg-[#E4DCD2] disabled:text-[#6B6776] sm:flex-none`}
              >
                Load tour
              </button>
              <button
                type="button"
                onClick={() => setFieldOpen(false)}
                className={`${btn} text-[#5E5A68] hover:bg-white`}
              >
                Cancel
              </button>
            </div>
          </div>
          <p className="mt-2 text-[12px] leading-4 text-[#5E5A68]">
            Some sites don&rsquo;t allow embedding. If so, we&rsquo;ll offer to open the tour in a new tab.
          </p>
        </div>
      )}

      {/* Frame */}
      {open && url && (
        <div className="border-t border-[#E4DCD2]">
          <div className="flex items-center justify-between gap-2 bg-[#FAF7F2] px-4 py-2">
            <p className="min-w-0 truncate text-[12px] font-semibold text-[#1A1A2E]">
              External tour <span className="font-medium text-[#5E5A68]">· {hostOf(url)}</span>
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-[#5E5A68] hover:bg-white hover:text-[#1A1A2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </button>
          </div>
          <div className="relative h-[55vh] bg-[#F3EEE6] sm:h-[60vh]">
            {loading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/80">
                <Loader2 className="h-6 w-6 animate-spin text-[#1A1A2E] motion-reduce:animate-none" />
                <p className="text-[12px] text-[#5E5A68]">Loading external tour…</p>
              </div>
            )}
            {failed && !loading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white p-4 text-center">
                <p className="text-[16px] font-bold text-[#1A1A2E]">This site won&rsquo;t allow embedding</p>
                <p className="max-w-md text-[14px] leading-5 text-[#5E5A68]">
                  Many portals (Zillow, Realtor.com) block inline 3D tours for security. Open the
                  walkthrough in a new tab, then come back to drop pins here.
                </p>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className={`${btn} bg-[#1A1A2E] text-white hover:bg-[#2A2A44]`}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Open in new tab
                </a>
              </div>
            )}
            <iframe
              key={url}
              src={url}
              title="External 3D tour"
              className="h-full w-full border-0"
              allow="fullscreen; vr; xr-spatial-tracking; accelerometer; gyroscope"
              onLoad={handleIframeLoad}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
            />
          </div>
        </div>
      )}
    </div>
  );
}
