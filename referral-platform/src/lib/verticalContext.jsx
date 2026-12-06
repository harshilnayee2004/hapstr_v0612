import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getVertical, REAL_ESTATE } from '@/lib/verticals';

const STORAGE_KEY = 'referral_vertical';

const VerticalContext = createContext(null);

export function VerticalProvider({ children }) {
  const [verticalSlug, setVerticalSlugState] = useState(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored && getVertical(stored)?.active !== false && stored !== 'recruiting') {
        return stored;
      }
      return REAL_ESTATE.slug;
    } catch {
      return REAL_ESTATE.slug;
    }
  });

  const setVerticalSlug = useCallback((slug) => {
    setVerticalSlugState(slug);
    try {
      sessionStorage.setItem(STORAGE_KEY, slug);
    } catch {
      // ignore
    }
  }, []);

  const vertical = getVertical(verticalSlug);

  return (
    <VerticalContext.Provider value={{ verticalSlug, vertical, setVerticalSlug }}>
      {children}
    </VerticalContext.Provider>
  );
}

export function useVertical() {
  const ctx = useContext(VerticalContext);
  if (!ctx) throw new Error('useVertical must be used within VerticalProvider');
  return ctx;
}
