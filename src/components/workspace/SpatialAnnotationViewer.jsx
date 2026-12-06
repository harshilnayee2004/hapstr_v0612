import { useEffect, useState } from 'react';
import useZipModel from '@/hooks/useZipModel';
import ModelViewer3D from '@/components/showcase/ModelViewer3D';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, Pin } from 'lucide-react';
import { pinAvatarColor, splitPinnedComments } from '@/lib/workspacePins';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function MapPinDropper({ onPin, pinMode }) {
  useMapEvents({
    click(e) {
      if (pinMode) onPin(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function MapRecenter({ lat, lng, zoom = 16 }) {
  const map = useMap();
  useEffect(() => {
    if (lat == null || lng == null) return;
    map.setView([lat, lng], Math.max(map.getZoom(), zoom));
  }, [lat, lng, zoom, map]);
  return null;
}

function resolveViewMode(hasModel, hasCoords, pendingPin) {
  if (pendingPin?.context === 'map') return 'map';
  if (pendingPin?.context === 'model' && hasModel) return 'model';
  if (!hasModel && hasCoords) return 'map';
  return 'model';
}

function mapPinIcon(num, color, isActive) {
  return L.divIcon({
    className: '',
    iconAnchor: [14, 28],
    html: `<div style="
      width:28px;height:28px;border-radius:50%;
      background:${isActive ? '#ffffff' : color};
      border:2.5px solid ${isActive ? color : '#ffffff'};
      display:flex;align-items:center;justify-content:center;
      font-size:11px;font-weight:700;color:${isActive ? color : '#fff'};
      box-shadow:0 2px 8px rgba(0,0,0,0.4);cursor:pointer;
    ">${num}</div>`,
  });
}

export default function SpatialAnnotationViewer({
  showcase,
  comments = [],
  activeCommentId,
  onCommentClick,
  onPinDropped,
  pinMode = false,
  pendingPin = null,
}) {
  const hasModel = !!showcase?.model_url;
  const hasCoords = !!(showcase?.lat && showcase?.lng);
  const [viewMode, setViewMode] = useState(() => resolveViewMode(hasModel, hasCoords, pendingPin));
  const { modelPins, mapPins } = splitPinnedComments(comments);
  const canDropModelPin = pinMode;
  const pendingMapPin =
    pendingPin?.context === 'map' && pendingPin.lat != null && pendingPin.lng != null
      ? pendingPin
      : null;
  const mapCenterLat = pendingMapPin?.lat ?? showcase?.lat ?? 35.6762;
  const mapCenterLng = pendingMapPin?.lng ?? showcase?.lng ?? 139.6503;

  useEffect(() => {
    setViewMode(resolveViewMode(hasModel, hasCoords, pendingPin));
  }, [hasModel, hasCoords, pendingPin?.context]);

  const { modelUrl, modelType, zipBlobUrls, loading: modelLoading } =
    useZipModel(showcase?.model_url, showcase?.model_type);

  return (
    <div className="flex flex-col h-full bg-card/40">
      {pinMode && (
        <div className="px-3 py-2 bg-primary/10 border-b border-primary/20 text-xs text-primary flex items-center gap-1.5 shrink-0">
          <Pin className="w-3.5 h-3.5" />
          {viewMode === 'model' ? 'Click on the 3D model surface to drop a pin' : 'Click on the map to drop a pin'}
        </div>
      )}

      <div className="flex-1 relative overflow-hidden" style={{ minHeight: 200 }}>
        {viewMode === 'model' ? (
          modelLoading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-card/80">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
              <span className="ml-2 text-xs text-muted-foreground">Loading model...</span>
            </div>
          ) : (
            <ModelViewer3D
              modelUrl={modelUrl}
              modelType={modelType}
              zipBlobUrls={zipBlobUrls}
              className="w-full h-full"
              pins={modelPins}
              activePinId={activeCommentId}
              onPinClick={onCommentClick}
              pinMode={pinMode}
              onPinDropped={canDropModelPin ? onPinDropped : null}
              pendingPin={pendingPin}
            />
          )
        ) : (
          <MapContainer
            center={[mapCenterLat, mapCenterLng]}
            zoom={pendingMapPin ? 16 : 15}
            style={{ height: '100%', width: '100%' }}
            className={pinMode ? 'cursor-crosshair' : ''}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; OpenStreetMap contributors'
            />
            {pendingMapPin && (
              <MapRecenter lat={pendingMapPin.lat} lng={pendingMapPin.lng} zoom={16} />
            )}
            {pinMode && (
              <MapPinDropper
                pinMode={pinMode}
                onPin={(lat, lng) => onPinDropped?.({ lat, lng, context: 'map' })}
              />
            )}
            {showcase?.lat && showcase?.lng && (
              <Marker position={[showcase.lat, showcase.lng]}>
                <Popup>{showcase.title}</Popup>
              </Marker>
            )}
            {pendingMapPin && (
              <Marker
                position={[pendingMapPin.lat, pendingMapPin.lng]}
                icon={mapPinIcon(mapPins.length + 1, '#1A1A2E', true)}
              />
            )}
            {mapPins.map((pin, idx) => (
              <Marker
                key={pin.id}
                position={[pin.pin_lat, pin.pin_lng]}
                icon={mapPinIcon(idx + 1, pinAvatarColor(pin.author_name), pin.id === activeCommentId)}
                eventHandlers={{ click: () => onCommentClick?.(pin.id) }}
              >
                <Popup>
                  <div className="text-sm">
                    <strong>{pin.author_name}</strong>
                    <p className="mt-1 text-xs">{pin.content}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>
    </div>
  );
}