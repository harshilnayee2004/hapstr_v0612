import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Globe } from 'lucide-react';

export default function MapboxScene({ showcases = [], selectedId, onSelect }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef({});
  const token = import.meta.env.VITE_MAPBOX_TOKEN;

  useEffect(() => {
    if (!token || !containerRef.current) return;
    mapboxgl.accessToken = token;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [-98.5795, 39.8283],
      zoom: 4,
      pitch: 55,
      bearing: -17,
      antialias: true,
    });
    mapRef.current = map;

    map.on('load', () => {
      map.setFog({ color: 'rgb(5, 8, 20)', 'high-color': 'rgb(10, 14, 39)', 'horizon-blend': 0.08 });

      const layers = map.getStyle().layers;
      const labelLayer = layers.find(l => l.type === 'symbol' && l.layout?.['text-field'])?.id;

      map.addLayer({
        id: 'hapstr-buildings',
        source: 'composite',
        'source-layer': 'building',
        filter: ['==', 'extrude', 'true'],
        type: 'fill-extrusion',
        minzoom: 14,
        paint: {
          'fill-extrusion-color': '#0d1b3e',
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.5, ['get', 'height']],
          'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.5, ['get', 'min_height']],
          'fill-extrusion-opacity': 0.85,
        }
      }, labelLayer);
    });

    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right');

    return () => {
      Object.values(markersRef.current).forEach(m => m.remove());
      markersRef.current = {};
      map.remove();
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const addMarkers = () => {
      Object.values(markersRef.current).forEach(m => m.remove());
      markersRef.current = {};

      showcases.forEach(sc => {
        if (!sc.lat || !sc.lng) return;
        const isSelected = sc.id === selectedId;

        const el = document.createElement('div');
        el.style.cssText = `
          width:${isSelected ? 24 : 16}px;height:${isSelected ? 24 : 16}px;
          border-radius:50%;
          background:${isSelected ? '#3b82f6' : '#1d4ed8'};
          border:2px solid ${isSelected ? '#93c5fd' : '#3b82f6'};
          box-shadow:0 0 ${isSelected ? 18 : 10}px ${isSelected ? '#3b82f6' : '#3b82f688'};
          cursor:pointer;transition:all 0.2s;
        `;
        el.addEventListener('click', (e) => { e.stopPropagation(); onSelect?.(sc); });

        const popup = new mapboxgl.Popup({ offset: 20, closeButton: false })
          .setHTML(`<div style="background:#1e293b;color:#f8fafc;padding:10px 14px;border-radius:10px;min-width:160px;font-family:Inter,sans-serif;">
            <div style="font-weight:700;font-size:13px;margin-bottom:2px">${sc.title || 'Untitled'}</div>
            ${sc.address ? `<div style="color:#94a3b8;font-size:11px">${sc.address}</div>` : ''}
            ${sc.price ? `<div style="color:#3b82f6;font-weight:700;font-size:13px;margin-top:4px">${sc.price}</div>` : ''}
            ${sc.beds ? `<div style="color:#64748b;font-size:11px">${sc.beds}bd · ${sc.baths}ba${sc.sqft ? ` · ${sc.sqft.toLocaleString()}sqft` : ''}</div>` : ''}
          </div>`);

        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([sc.lng, sc.lat])
          .setPopup(popup)
          .addTo(map);
        markersRef.current[sc.id] = marker;
      });
    };

    if (map.loaded()) addMarkers();
    else map.on('load', addMarkers);
  }, [showcases, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const sc = showcases.find(s => s.id === selectedId);
    if (!sc?.lat || !sc?.lng) return;
    map.flyTo({ center: [sc.lng, sc.lat], zoom: 17, pitch: 65, bearing: 30, duration: 2000 });
  }, [selectedId]);

  if (!token) {
    return (
      <div className="w-full h-full bg-card flex flex-col items-center justify-center gap-4 text-center px-6">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Globe className="w-8 h-8 text-primary" />
        </div>
        <div>
          <h3 className="font-display font-bold text-foreground">Mapbox Token Required</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            Add your free Mapbox token as <code className="bg-secondary px-1 rounded text-primary">VITE_MAPBOX_TOKEN</code> in Settings → Secrets.
          </p>
          <a href="https://account.mapbox.com" target="_blank" rel="noreferrer" className="text-xs text-primary mt-2 inline-block hover:underline">
            Get a free token at mapbox.com →
          </a>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" />;
}