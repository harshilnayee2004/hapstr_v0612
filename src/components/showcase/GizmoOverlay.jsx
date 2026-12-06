import { useEffect, useRef, useState } from 'react';

const RING_RADIUS = 72;
const HANDLE_SIZE = 11;

function getCorners(cx, cy, r) {
  return [
    { x: cx - r, y: cy - r, cursor: 'nw-resize' },
    { x: cx + r, y: cy - r, cursor: 'ne-resize' },
    { x: cx + r, y: cy + r, cursor: 'se-resize' },
    { x: cx - r, y: cy + r, cursor: 'sw-resize' },
  ];
}

export default function GizmoOverlay({ viewer, editPosition, activeTool, onChange }) {
  const [screenPos, setScreenPos] = useState(null);
  const cesiumRef = useRef(null);
  const rafRef = useRef(null);
  const dragRef = useRef(null);
  const screenPosRef = useRef(null);
  const terrainAltRef = useRef(0);

  useEffect(() => {
    import('cesium').then(m => { cesiumRef.current = m.default || m; });
  }, []);

  // Sample terrain height once whenever lat/lng changes so the gizmo projects at the correct altitude
  useEffect(() => {
    if (!viewer || !editPosition) return;
    const sample = async () => {
      const Cesium = cesiumRef.current;
      if (!Cesium || !viewer || viewer.isDestroyed()) return;
      try {
        const carto = Cesium.Cartographic.fromDegrees(editPosition.lng, editPosition.lat);
        const [sampled] = await Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, [carto]);
        terrainAltRef.current = sampled.height || 0;
      } catch (_) {}
    };
    sample();
  }, [viewer, editPosition?.lat, editPosition?.lng]);

  useEffect(() => {
    if (!viewer || !editPosition) { setScreenPos(null); return; }

    const tick = () => {
      const Cesium = cesiumRef.current;
      if (!Cesium || !viewer || viewer.isDestroyed()) return;
      try {
        const alt = terrainAltRef.current + (editPosition.elevationOffset || 0) + 2;
        const worldPos = Cesium.Cartesian3.fromDegrees(editPosition.lng, editPosition.lat, alt);
        const fn = Cesium.SceneTransforms.wgs84ToWindowCoordinates
          || Cesium.SceneTransforms.worldToWindowCoordinates;
        const sp = fn && fn(viewer.scene, worldPos);
        if (sp) {
          screenPosRef.current = { x: sp.x, y: sp.y };
          setScreenPos({ x: sp.x, y: sp.y });
        }
      } catch (_) {}
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [viewer, editPosition?.lat, editPosition?.lng, editPosition?.elevationOffset]);

  const handleRotateDown = (e) => {
    if (activeTool !== 'rotate') return;
    e.stopPropagation(); e.preventDefault();
    const sp = screenPosRef.current;
    if (!sp) return;
    const startAngle = Math.atan2(e.clientY - sp.y, e.clientX - sp.x);
    const startRotation = editPosition?.rotation || 0;
    dragRef.current = { type: 'rotate', startAngle, startRotation };
    const onMove = (me) => {
      const sp2 = screenPosRef.current;
      if (!sp2 || !dragRef.current) return;
      const a = Math.atan2(me.clientY - sp2.y, me.clientX - sp2.x);
      const delta = (a - dragRef.current.startAngle) * (180 / Math.PI);
      onChange(prev => ({ ...prev, rotation: +((dragRef.current.startRotation + delta + 360) % 360).toFixed(1) }));
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleScaleDown = (e) => {
    if (activeTool !== 'scale') return;
    e.stopPropagation(); e.preventDefault();
    const sp = screenPosRef.current;
    if (!sp) return;
    const startDist = Math.hypot(e.clientX - sp.x, e.clientY - sp.y) || RING_RADIUS;
    const startScale = editPosition?.scale || 1;
    dragRef.current = { type: 'scale', startDist, startScale };
    const onMove = (me) => {
      const sp2 = screenPosRef.current;
      if (!sp2 || !dragRef.current) return;
      const d = Math.hypot(me.clientX - sp2.x, me.clientY - sp2.y);
      const ns = Math.max(0.1, Math.min(10, dragRef.current.startScale * (d / dragRef.current.startDist)));
      onChange(prev => ({ ...prev, scale: +ns.toFixed(2) }));
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  if (!screenPos) return null;

  const { x, y } = screenPos;
  const scale = editPosition?.scale || 1;
  const rotation = editPosition?.rotation || 0;
  const r = Math.max(48, Math.min(180, RING_RADIUS * scale));
  const rotRad = ((rotation - 90) * Math.PI) / 180;
  const rotHX = x + r * Math.cos(rotRad);
  const rotHY = y + r * Math.sin(rotRad);
  const corners = getCorners(x, y, r);
  const isRotate = activeTool === 'rotate';
  const isScale = activeTool === 'scale';

  return (
    <svg
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 25, overflow: 'visible' }}
    >
      {/* Shadow footprint */}
      <ellipse cx={x} cy={y + r * 0.55} rx={r * 1.1} ry={r * 0.25} fill="rgba(0,0,0,0.25)" style={{ pointerEvents: 'none' }} />

      {/* Dashed bounding box */}
      <rect
        x={x - r} y={y - r} width={r * 2} height={r * 2}
        fill="none"
        stroke={isScale ? '#fbbf24' : 'rgba(99,179,237,0.5)'}
        strokeWidth={1.5} strokeDasharray="6,4"
        style={{ pointerEvents: 'none' }}
      />

      {/* Rotation ring */}
      <circle
        cx={x} cy={y} r={r}
        fill="none"
        stroke={isRotate ? '#60a5fa' : 'rgba(96,165,250,0.25)'}
        strokeWidth={isRotate ? 5 : 2.5}
        style={{ pointerEvents: isRotate ? 'stroke' : 'none', cursor: isRotate ? 'grab' : 'default' }}
        onMouseDown={handleRotateDown}
      />

      {/* Rotation handle + line */}
      {isRotate && (
        <>
          <line x1={x} y1={y} x2={rotHX} y2={rotHY}
            stroke="rgba(96,165,250,0.6)" strokeWidth={1.5} strokeDasharray="4,3"
            style={{ pointerEvents: 'none' }} />
          <circle cx={rotHX} cy={rotHY} r={9}
            fill="#3b82f6" stroke="white" strokeWidth={2.5}
            style={{ pointerEvents: isRotate ? 'all' : 'none', cursor: 'grab' }}
            onMouseDown={handleRotateDown} />
        </>
      )}

      {/* Rotation arc label */}
      {isRotate && (
        <text x={x + r + 10} y={y - 6} fill="#93c5fd" fontSize={11} fontFamily="monospace" style={{ pointerEvents: 'none' }}>
          {rotation.toFixed(1)}°
        </text>
      )}

      {/* Scale handles */}
      {corners.map((c, i) => (
        <rect key={i}
          x={c.x - HANDLE_SIZE / 2} y={c.y - HANDLE_SIZE / 2}
          width={HANDLE_SIZE} height={HANDLE_SIZE}
          rx={2}
          fill={isScale ? '#fbbf24' : 'rgba(96,165,250,0.7)'}
          stroke="white" strokeWidth={2}
          style={{ pointerEvents: isScale ? 'all' : 'none', cursor: isScale ? c.cursor : 'default' }}
          onMouseDown={handleScaleDown}
        />
      ))}

      {/* Scale label */}
      {isScale && (
        <text x={x + r + 10} y={y - 6} fill="#fde68a" fontSize={11} fontFamily="monospace" style={{ pointerEvents: 'none' }}>
          {(scale * 100).toFixed(0)}%
        </text>
      )}

      {/* Center anchor */}
      <line x1={x - 16} y1={y} x2={x + 16} y2={y} stroke="rgba(96,165,250,0.9)" strokeWidth={1.5} style={{ pointerEvents: 'none' }} />
      <line x1={x} y1={y - 16} x2={x} y2={y + 16} stroke="rgba(96,165,250,0.9)" strokeWidth={1.5} style={{ pointerEvents: 'none' }} />
      <circle cx={x} cy={y} r={5} fill="#3b82f6" stroke="white" strokeWidth={2} style={{ pointerEvents: 'none' }} />

      {/* Coordinate badge */}
      {editPosition && (
        <>
          <rect x={x - r - 4} y={y + r + 8} width={130} height={32} rx={5} fill="rgba(15,23,42,0.85)" style={{ pointerEvents: 'none' }} />
          <text x={x - r + 6} y={y + r + 21} fill="#93c5fd" fontSize={10} fontFamily="monospace" style={{ pointerEvents: 'none' }}>
            {(editPosition.lat || 0).toFixed(6)}
          </text>
          <text x={x - r + 6} y={y + r + 34} fill="#93c5fd" fontSize={10} fontFamily="monospace" style={{ pointerEvents: 'none' }}>
            {(editPosition.lng || 0).toFixed(6)}
          </text>
        </>
      )}
    </svg>
  );
}