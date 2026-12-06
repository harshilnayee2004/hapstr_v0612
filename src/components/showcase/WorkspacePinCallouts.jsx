import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { getDemoCommentsForShowcase } from '@/data/demoBuyerIntelligence';
import { pinStyleForComment } from '@/lib/workspaceComments';
import { getPropertyModelMatrix } from '@/lib/cesiumPlacement';
import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

function formatPinTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

export default function WorkspacePinCallouts({
  viewerRef,
  showcase,
  refreshKey = 0,
  activePinId = null,
  onPinClick,
  maxVisible = 6,
  channelFilter,
}) {
  const [pins, setPins] = useState([]);
  const [layouts, setLayouts] = useState([]);
  const [hoveredPinId, setHoveredPinId] = useState(null);
  const hoverClearTimer = useRef({});
  const cesiumRef = useRef(null);
  const containerRef = useRef(null);

  const pinPointerEnter = useCallback((pinId) => {
    clearTimeout(hoverClearTimer.current[pinId]);
    setHoveredPinId(pinId);
  }, []);

  const pinPointerLeave = useCallback((pinId) => {
    hoverClearTimer.current[pinId] = setTimeout(() => {
      setHoveredPinId((current) => (current === pinId ? null : current));
    }, 120);
  }, []);

  const loadPins = useCallback(async () => {
    if (!showcase?.id) return;
    let all;
    if (showcase.id.startsWith('demo-showcase')) {
      all = getDemoCommentsForShowcase(showcase.id);
    } else {
      // Route through the backend function so channel access is enforced
      // server-side (a read-only listing owner only ever receives the realtor
      // channel, never private/family discussions).
      try {
        const { comments: data } = await listClassicWorkspaceComments({ showcase_id: showcase.id, limit: 500 });
        all = data;
      } catch {
        all = [];
      }
    }
    let spatial = all.filter((c) => c.pin_context != null && !c.parent_id);
    if (channelFilter) spatial = spatial.filter((c) => (c.channel || 'family') === channelFilter);
    spatial = spatial.slice(0, maxVisible);
    setPins(spatial);
  }, [showcase?.id, maxVisible, channelFilter]);

  useEffect(() => {
    loadPins();
  }, [loadPins, refreshKey]);

  // Live updates: re-load when a new comment lands for this showcase.
  useEffect(() => {
    if (!showcase?.id || showcase.id.startsWith('demo-showcase')) return;
    const unsubscribe = base44.entities.ClassicWorkspaceComment.subscribe((event) => {
      if (event?.data?.showcase_id !== showcase.id) return;
      loadPins();
    });
    return unsubscribe;
  }, [showcase?.id, loadPins]);

  useEffect(() => () => {
    Object.values(hoverClearTimer.current).forEach(clearTimeout);
  }, []);

  const projectPins = useCallback(() => {
    const viewer = viewerRef?.current || viewerRef;
    const Cesium = cesiumRef.current;
    const container = containerRef.current;
    if (!viewer || viewer.isDestroyed?.() || !viewer.scene || !Cesium || !container || pins.length === 0) {
      setLayouts((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const scene = viewer.scene;
    const canvas = scene.canvas;
    const rect = canvas.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const toWindow = Cesium.SceneTransforms.wgs84ToWindowCoordinates
      || Cesium.SceneTransforms.worldToWindowCoordinates;

    const modelMatrix = pins.some((p) => p.pin_context === 'model')
      ? getPropertyModelMatrix(viewer, Cesium, 'property-model')
      : null;

    const next = pins.map((pin, index) => {
      let world = null;
      if (pin.pin_context === 'map' && pin.pin_lat != null && pin.pin_lng != null) {
        world = Cesium.Cartesian3.fromDegrees(pin.pin_lng, pin.pin_lat, 0);
      } else if (pin.pin_context === 'model' && modelMatrix && pin.pin_x != null) {
        const local = new Cesium.Cartesian3(pin.pin_x, pin.pin_y, pin.pin_z || 0);
        world = Cesium.Matrix4.multiplyByPoint(modelMatrix, local, new Cesium.Cartesian3());
      }
      if (!world) return null;

      const screen = toWindow?.(scene, world);
      if (!screen) return null;

      const x = screen.x + rect.left - containerRect.left;
      const y = screen.y + rect.top - containerRect.top;
      if (x < -80 || y < -80 || x > containerRect.width + 80 || y > containerRect.height + 80) {
        return null;
      }

      const style = pinStyleForComment(pin);
      const side = index % 2 === 0 ? 'right' : 'left';
      const bubbleOffsetX = side === 'right' ? 118 : -118;
      const bubbleOffsetY = -72;

      return {
        pin,
        style,
        anchorX: x,
        anchorY: y,
        bubbleOffsetX,
        bubbleOffsetY,
        side,
        isActive: activePinId === pin.id,
      };
    }).filter(Boolean);

    setLayouts((prev) => {
      if (prev.length !== next.length) return next;
      for (let i = 0; i < next.length; i += 1) {
        const a = prev[i];
        const b = next[i];
        if (
          a.pin.id !== b.pin.id
          || a.anchorX !== b.anchorX
          || a.anchorY !== b.anchorY
          || a.bubbleOffsetX !== b.bubbleOffsetX
          || a.bubbleOffsetY !== b.bubbleOffsetY
          || a.isActive !== b.isActive
        ) {
          return next;
        }
      }
      return prev;
    });
  }, [viewerRef, pins, activePinId]);

  useEffect(() => {
    let cancelled = false;
    let rafId;

    const loop = async () => {
      if (cancelled) return;
      if (!cesiumRef.current) {
        cesiumRef.current = await import('cesium');
      }
      projectPins();
      rafId = requestAnimationFrame(loop);
    };

    const start = () => {
      const viewer = viewerRef?.current || viewerRef;
      if (viewer && !viewer.isDestroyed?.() && viewer.scene) {
        loop();
      } else {
        rafId = requestAnimationFrame(start);
      }
    };
    start();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [viewerRef, projectPins]);

  if (!pins.length) return null;

  return (
    <div ref={containerRef} className="absolute inset-0 z-[18] pointer-events-none overflow-hidden">
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {layouts.map(({ pin, style, anchorX, anchorY, bubbleOffsetX, bubbleOffsetY }) => {
          const expanded = hoveredPinId === pin.id;
          if (!expanded) return null;
          const bubbleX = anchorX + bubbleOffsetX;
          const bubbleY = anchorY + bubbleOffsetY;
          return (
            <line
              key={`line-${pin.id}`}
              x1={anchorX}
              y1={anchorY}
              x2={bubbleX + (bubbleOffsetX > 0 ? -40 : 40)}
              y2={bubbleY + 28}
              stroke={style.pin}
              strokeWidth={2}
              strokeOpacity={0.9}
            />
          );
        })}
      </svg>

      {layouts.map(({ pin, style, anchorX, anchorY, bubbleOffsetX, bubbleOffsetY, isActive }) => {
        const expanded = hoveredPinId === pin.id;
        const bubbleX = anchorX + bubbleOffsetX;
        const bubbleY = anchorY + bubbleOffsetY;

        return (
          <div
            key={pin.id}
            className="absolute pointer-events-none"
            style={{ left: anchorX, top: anchorY }}
          >
            <button
              type="button"
              onClick={() => onPinClick?.(pin.id)}
              onMouseEnter={() => pinPointerEnter(pin.id)}
              onMouseLeave={() => pinPointerLeave(pin.id)}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-[11px] font-bold text-white transition-transform pointer-events-auto ${
                isActive ? 'ring-2 ring-white/80 scale-110' : 'hover:scale-105'
              }`}
              style={{
                left: 0,
                top: 0,
                backgroundColor: style.pin,
                boxShadow: isActive ? `0 0 0 4px ${style.pin}55` : undefined,
              }}
              aria-label={`Pin by ${pin.author_name}`}
            >
              {initials(pin.author_name)}
            </button>

            <div
              className={`absolute w-[200px] text-left rounded-2xl border backdrop-blur-md shadow-2xl transition-all duration-150 ${
                expanded
                  ? 'opacity-100 scale-100 pointer-events-auto'
                  : 'opacity-0 scale-95 pointer-events-none'
              }`}
              style={{
                left: bubbleOffsetX,
                top: bubbleOffsetY,
                transform: expanded ? 'translate(-50%, 0)' : 'translate(-50%, 4px)',
                borderColor: `${style.pin}88`,
                background: 'rgba(8, 12, 24, 0.88)',
              }}
              onMouseEnter={() => pinPointerEnter(pin.id)}
              onMouseLeave={() => pinPointerLeave(pin.id)}
            >
              <button
                type="button"
                onClick={() => onPinClick?.(pin.id)}
                className="w-full text-left"
              >
                <div className="flex items-start gap-2.5 p-3">
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: style.pin }}
                  >
                    {initials(pin.author_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-white truncate">{pin.author_name}</span>
                      {pin.author_role && (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                          style={{ color: style.pin, background: `${style.pin}22` }}
                        >
                          {pin.author_role}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-white/85 leading-snug mt-1 line-clamp-3">{pin.content}</p>
                    {formatPinTime(pin.created_date) && (
                      <p className="text-[9px] text-white/40 mt-1">{formatPinTime(pin.created_date)}</p>
                    )}
                  </div>
                </div>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}