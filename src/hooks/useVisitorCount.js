import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

const CACHE_KEY = 'hapstr-visitor-count-v1';

function readCachedCount() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  } catch {
    return null;
  }
}

function writeCachedCount(count) {
  try {
    localStorage.setItem(CACHE_KEY, String(count));
  } catch {
    // private mode / quota
  }
}

/**
 * Live unique-visitor count for landing social proof.
 * Seeds from localStorage so the UI never flashes a fake placeholder (e.g. 100).
 */
export function useVisitorCount() {
  const [visitorCount, setVisitorCount] = useState(() => readCachedCount());

  useEffect(() => {
    let cancelled = false;
    base44.functions
      .invoke('analytics/visitorCount', {})
      .then((res) => {
        const count = res?.data?.count;
        if (cancelled || typeof count !== 'number' || !Number.isFinite(count) || count <= 0) return;
        const next = Math.round(count);
        writeCachedCount(next);
        setVisitorCount(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return visitorCount;
}

/** Copy for the social-proof line; omits a number until one is known. */
export function lovedByUsersLabel(visitorCount) {
  if (visitorCount == null) return 'Loved by home buyers';
  return `Loved by ${visitorCount.toLocaleString('en-US')} buyers`;
}
