import { useEffect, useState } from 'react';

/**
 * Watches the workspace scroll container and reports
 * - scrolled: content has moved under the bar (show the hairline),
 * - pastTitle: the page's own <h1> has scrolled out of view (show the compact title).
 * This mirrors the native "large title" pattern, so the title is never shown twice.
 */
export function useScrolledState(pathname, barBottom = 52) {
  const [state, setState] = useState({ scrolled: false, pastTitle: false });

  useEffect(() => {
    const el = document.getElementById('workspace-main');
    if (!el) return undefined;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const top = el.getBoundingClientRect().top;
      const h1 = el.querySelector('h1');
      const pastTitle = h1 ? h1.getBoundingClientRect().bottom < top + 4 : el.scrollTop > 48;
      const scrolled = el.scrollTop > 2;
      setState((prev) => (prev.scrolled === scrolled && prev.pastTitle === pastTitle ? prev : { scrolled, pastTitle }));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    el.addEventListener('scroll', onScroll, { passive: true });
    const t = window.setTimeout(measure, 600); // after lazy content renders
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.clearTimeout(t);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [pathname, barBottom]);

  return state;
}
