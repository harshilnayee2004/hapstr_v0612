import { useEffect, useMemo } from 'react';
import { MapContainer, CircleMarker, Popup, useMap } from 'react-leaflet';
import DarkBasemapLayers, { DARK_BASEMAP_MAX_ZOOM } from '@/components/maps/DarkBasemapLayers';
import { intensityColor, intentColor, radiusForWeight } from '../lib/colorScale';
import 'leaflet/dist/leaflet.css';

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points?.length) return;
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    map.fitBounds(
      [
        [Math.min(...lats), Math.min(...lngs)],
        [Math.max(...lats), Math.max(...lngs)],
      ],
      { padding: [40, 40], maxZoom: 12 },
    );
  }, [map, points]);
  return null;
}

export default function HeatMapCanvas({
  points = [],
  mode = 'activity',
  height = 420,
  onSelectPoint,
}) {
  const maxWeight = useMemo(() => Math.max(...points.map((p) => p.weight || 1), 1), [points]);
  const center = points[0] ? [points[0].lat, points[0].lng] : [39.5, -98.35];

  return (
    <div className="rounded-xl overflow-hidden border border-border/60 bg-card" style={{ height }}>
      <MapContainer center={center} zoom={4} maxZoom={DARK_BASEMAP_MAX_ZOOM} scrollWheelZoom className="h-full w-full" style={{ background: '#0b1220' }}>
        <DarkBasemapLayers />
        <FitBounds points={points} />
        {points.map((p) => {
          const color = mode === 'intent'
            ? intentColor(p.intent_score || 5)
            : intensityColor(p.intensity ?? (p.weight / maxWeight));
          return (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lng]}
              radius={radiusForWeight(p.weight, maxWeight)}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: 0.45,
                weight: 1,
                opacity: 0.85,
              }}
              eventHandlers={{
                click: () => onSelectPoint?.(p),
              }}
            >
              <Popup>
                <div className="text-xs space-y-1 min-w-[140px]">
                  <p className="font-semibold">{p.city || 'Activity cluster'}</p>
                  <p>{p.count || 1} events · weight {Math.round(p.weight)}</p>
                  {p.intent_score != null && <p>Avg intent {Number(p.intent_score).toFixed(1)}/9</p>}
                  {p.listing_count != null && <p>{p.listing_count} listings</p>}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
