import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import FeedbackModal from '@/components/feedback/FeedbackModal';
import { listMyFeedback } from '@/lib/feedbackApi';
import { ASK_AI_RAINBOW_CSS } from '@/components/feedback/askAiStyles';

const STORAGE_KEY = 'hapstr-ask-ai-position';
const DRAG_THRESHOLD = 6;
const VIEWPORT_MARGIN = 12;

function readStoredPosition() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

function clampPosition(x, y, width, height) {
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, y), maxY),
  };
}

function persistPosition(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export default function GlobalFeedbackButton() {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(readStoredPosition);
  const [dragging, setDragging] = useState(false);
  const [launchContext, setLaunchContext] = useState(null);
  const containerRef = useRef(null);
  const fabRef = useRef(null);
  const modalDragRef = useRef(null);
  const dragRef = useRef(null);
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  const { data } = useQuery({
    queryKey: ['my-feedback-unread', isAuthenticated],
    queryFn: listMyFeedback,
    enabled: isAuthenticated,
    refetchInterval: 60000,
  });

  const unreadCount = data?.unread_count || 0;

  const keepWithinViewport = useCallback((persist = false) => {
    const container = containerRef.current;
    if (!container) return;

    const { width, height } = container.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;

    setPosition((current) => {
      const rect = container.getBoundingClientRect();
      const base = current || { x: rect.left, y: rect.top };
      const next = clampPosition(base.x, base.y, width, height);
      if (current && next.x === current.x && next.y === current.y) return current;
      if (persist || current) persistPosition(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onResize = () => keepWithinViewport(true);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [keepWithinViewport]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(() => {
      keepWithinViewport(Boolean(position));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [keepWithinViewport, position, open]);

  useEffect(() => {
    // After open/close the panel height changes — re-clamp on next paint.
    const id = window.requestAnimationFrame(() => keepWithinViewport(Boolean(position)));
    return () => window.cancelAnimationFrame(id);
  }, [open, keepWithinViewport, position]);

  useEffect(() => {
    // Clamp any stale localStorage position on first mount.
    const id = window.requestAnimationFrame(() => keepWithinViewport(true));
    return () => window.cancelAnimationFrame(id);
  }, [keepWithinViewport]);

  useEffect(() => {
    const handleOpenAskAi = (event) => {
      const detail = event?.detail || {};
      setLaunchContext({
        ...detail,
        launchedAt: Date.now(),
      });
      setOpen(true);
    };

    window.addEventListener('hapstr:ask-ai-open', handleOpenAskAi);
    return () => window.removeEventListener('hapstr:ask-ai-open', handleOpenAskAi);
  }, []);

  const startDrag = (e, handleRef, { toggleOnClick = false } = {}) => {
    if (e.button !== 0) return;

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
      toggleOnClick,
      handleRef,
    };

    if (!position) {
      setPosition({ x: rect.left, y: rect.top });
    }

    handleRef?.current?.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const handleFabPointerDown = (e) => startDrag(e, fabRef, { toggleOnClick: true });
  const handleModalPointerDown = (e) => startDrag(e, modalDragRef, { toggleOnClick: false });

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.moved && (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD)) {
      drag.moved = true;
      setDragging(true);
    }

    if (!drag.moved) return;

    const container = containerRef.current;
    if (!container) return;

    const { width, height } = container.getBoundingClientRect();
    const next = clampPosition(drag.originX + dx, drag.originY + dy, width, height);
    setPosition(next);
    e.preventDefault();
  };

  const handlePointerUp = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    drag.handleRef?.current?.releasePointerCapture(e.pointerId);
    dragRef.current = null;
    setDragging(false);

    if (drag.moved) {
      setPosition((current) => {
        if (!current || !containerRef.current) return current;
        const { width, height } = containerRef.current.getBoundingClientRect();
        const next = clampPosition(current.x, current.y, width, height);
        persistPosition(next);
        return next;
      });
      return;
    }

    if (drag.toggleOnClick) {
      setOpen((value) => !value);
    }
  };

  const handlePointerCancel = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    drag.handleRef?.current?.releasePointerCapture(e.pointerId);
    dragRef.current = null;
    setDragging(false);
    keepWithinViewport(true);
  };

  const alignEnd = !position || position.x > window.innerWidth * 0.45;

  return (
    <>
      <style>{ASK_AI_RAINBOW_CSS}</style>

      <div
        ref={containerRef}
        className={`fixed z-[60] flex flex-col gap-3 max-w-[calc(100vw-1.5rem)] ${
          alignEnd ? 'items-end' : 'items-start'
        } ${position ? '' : 'bottom-5 right-5'}`}
        style={
          position
            ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' }
            : undefined
        }
      >
        {open && (
          <FeedbackModal
            pagePath={location.pathname}
            onClose={() => setOpen(false)}
            unreadCount={unreadCount}
            launchContext={launchContext}
            dragHandleProps={{
              ref: modalDragRef,
              onPointerDown: handleModalPointerDown,
              onPointerMove: handlePointerMove,
              onPointerUp: handlePointerUp,
              onPointerCancel: handlePointerCancel,
              dragging,
            }}
          />
        )}

        <div
          ref={fabRef}
          className={`ask-ai-rainbow-wrap touch-none select-none ${open ? '' : 'ask-ai-fab-glow'} ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          onPointerDown={handleFabPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <button
            type="button"
            title={open ? 'Close Ask AI' : 'Ask AI — drag to move'}
            aria-label={open ? 'Close Ask AI assistant' : 'Open Ask AI assistant'}
            className="relative flex items-center gap-2.5 pl-3 pr-4 py-2.5 rounded-full bg-[#0c1220] text-white border border-white/10 hover:bg-[#121a2e] transition-colors pointer-events-none"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary via-fuchsia-500 to-violet-500 flex items-center justify-center shadow-lg shadow-primary/30">
              {open ? (
                <X className="w-4 h-4 text-white" />
              ) : (
                <Sparkles className="w-4 h-4 text-white" />
              )}
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-bold leading-none">{open ? 'Close' : 'Ask AI'}</p>
              <p className="text-[10px] text-white/60 mt-0.5 leading-none">
                {open ? 'Assistant' : 'AI helper'}
              </p>
            </div>
            {!open && unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#0c1220]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </>
  );
}