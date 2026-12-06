import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { MapPin, Car, Bus, Bike, Footprints, Loader2, X, ChevronDown, ChevronUp, Navigation, Home, Route, Compass } from 'lucide-react';
import AddressAutocompleteInput from '@/components/showcase/AddressAutocompleteInput';
import { geocodeAddress, formatDistanceForUnit } from '@/lib/addressSearch';
import { addRainbowRouteLines, removeRouteLineEntities } from '@/lib/rainbowRouteLine';
import { planCommuteRoutes } from '@/lib/routePlanning';
import {
  EVERYDAY_PLACE_TYPES,
  getEverydayPlacesForShowcase,
  incrementRoutePlanCount,
  loadDemoEverydayPlaces,
  routePlanKeyForType,
  upsertDemoEverydayPlace,
  upsertEverydayPlace,
} from '@/lib/buyerEverydayPlaces';

const AMENITY_TYPES = [
  { key: 'school', label: 'School', mark: 'Sc' },
  { key: 'subway', label: 'Subway', mark: 'Su' },
  { key: 'bus_stop', label: 'Bus Stop', mark: 'Bu' },
  { key: 'hospital', label: 'Hospital', mark: 'H' },
  { key: 'grocery', label: 'Grocery', mark: 'G' },
  { key: 'post_office', label: 'Post Office', mark: 'P' },
  { key: 'bank', label: 'Bank', mark: 'Bk' },
  { key: 'park', label: 'Park', mark: 'Pk' },
  { key: 'restaurant', label: 'Restaurant', mark: 'R' },
  { key: 'pharmacy', label: 'Pharmacy', mark: 'Ph' },
];

const PLACE_TYPE_MARKS = {
  work: 'W',
  school: 'Sc',
  hospital: 'H',
  grocery: 'G',
  transport: 'Su',
  custom: '·',
};

function amenityMarkForKey(key) {
  return AMENITY_TYPES.find((t) => t.key === key)?.mark ?? '·';
}

function resolveAmenityMark(amenity) {
  const mark = amenity?.mark;
  if (typeof mark === 'string' && mark.length > 0 && mark.length <= 2) return mark;
  return amenityMarkForKey(amenity?.key);
}

function markForPlaceTypeId(typeId) {
  return PLACE_TYPE_MARKS[typeId] ?? '·';
}

function MarkBadge({ mark, className = '' }) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 w-7 h-7 rounded-md bg-white/10 border border-white/15 text-[10px] font-bold text-white/85 tracking-tight tabular-nums ${className}`}
      aria-hidden
    >
      {mark}
    </span>
  );
}

const TRANSPORT_MODES = [
  { key: 'car', label: 'Car', icon: Car },
  { key: 'transit', label: 'Transit', icon: Bus },
  { key: 'bike', label: 'Bike', icon: Bike },
  { key: 'walk', label: 'Walk', icon: Footprints },
];

const QUICK_DESTINATIONS = ['Work', 'School', 'Grocery store', 'Gym', 'Hospital'];

function formatCommuteTime(minutes) {
  if (minutes == null || !Number.isFinite(minutes)) return null;
  const mins = Math.round(minutes);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remainder = mins % 60;
  return remainder > 0 ? `${hours}h ${remainder}m` : `${hours}h`;
}

const PANELS = [
  { id: 'navigate', label: 'Commute Routes', icon: Route, hint: 'Plan trips on the map' },
  { id: 'explore', label: 'Nearby Places', icon: MapPin, hint: 'Schools, parks & shops' },
];

// Minimum screen-pixel radius for building-only mode (fallback + floor)
const MIN_SPOTLIGHT_PX = 180;
// Geographic radius for "Building only" — large enough to cover the listing footprint
const BUILDING_ONLY_RADIUS_M = 120;

const MIN_SEARCH_RADIUS_M = 50;
const SEARCH_RADIUS_STEP_M = 50;
const MAX_SEARCH_RADIUS_M = 2000;

/** Discrete slider stops: 0 = building only, then 50m, 100m, … step 50m (as km or mi). */
function radiusStopsForUnit(unit) {
  if (unit === 'km') {
    return [0, ...Array.from({ length: 40 }, (_, i) => Math.round((0.05 + i * 0.05) * 100) / 100)];
  }
  const maxM = 6 * 1609.34;
  const stops = [0];
  for (let m = MIN_SEARCH_RADIUS_M; m <= maxM; m += SEARCH_RADIUS_STEP_M) {
    stops.push(Math.round((m / 1609.34) * 100) / 100);
  }
  return stops;
}

function radiusToMeters(radius, unit) {
  if (radius === 0) return 0;
  if (unit === 'km') return radius * 1000;
  return radius * 1609.34;
}

function snapRadiusToUnit(meters, unit) {
  const stops = radiusStopsForUnit(unit);
  if (meters <= 0) return 0;
  const value = unit === 'km' ? meters / 1000 : meters / 1609.34;
  return stops.reduce(
    (best, stop) => (Math.abs(stop - value) < Math.abs(best - value) ? stop : best),
    stops[1] ?? stops[0],
  );
}

function formatRadiusLabel(radius, unit) {
  if (radius === 0) return 'Building only';
  if (unit === 'km') {
    if (radius < 1) return `${Math.round(radius * 1000)} m`;
    return radius < 10 ? `${radius.toFixed(1)} km` : `${Math.round(radius)} km`;
  }
  return `${radius} mi`;
}

function formatRadiusForPrompt(radius, unit) {
  if (radius === 0) return 'building only';
  const meters = Math.round(radiusToMeters(radius, unit));
  if (meters < 1000) return `${meters}m`;
  if (unit === 'km') return `${radius}km`;
  return `${radius}mi`;
}

/** Project a ground distance in meters to screen pixels around a world-space center. */
function metersToScreenRadius(Cesium, scene, centerCartesian, meters, centerScreen) {
  const enu = Cesium.Transforms.eastNorthUpToFixedFrame(centerCartesian);
  const toWindow = Cesium.SceneTransforms.wgs84ToWindowCoordinates
    || Cesium.SceneTransforms.worldToWindowCoordinates;

  // Sample E/W and N/S; use the smaller axis so a circular CSS mask fits inside
  // the screen-space ellipse (avoids overshooting when the camera is tilted).
  const radii = [];
  for (const [ex, ny] of [[meters, 0], [0, meters]]) {
    for (const sign of [-1, 1]) {
      const edge = Cesium.Matrix4.multiplyByPoint(
        enu,
        new Cesium.Cartesian3(ex * sign, ny * sign, 0),
        new Cesium.Cartesian3(),
      );
      const edgeScreen = toWindow?.(scene, edge);
      if (edgeScreen) {
        radii.push(Math.hypot(edgeScreen.x - centerScreen.x, edgeScreen.y - centerScreen.y));
      }
    }
  }
  if (!radii.length) return null;
  return Math.min(...radii);
}

/** Cesium window coords are in canvas buffer pixels; overlay uses CSS pixels. */
function canvasToCss(canvas, rect, x, y) {
  const scaleX = rect.width / canvas.width;
  const scaleY = rect.height / canvas.height;
  return { x: x * scaleX, y: y * scaleY, scale: (scaleX + scaleY) / 2 };
}

export default function NeighborhoodExplorer({ showcase, viewer, open, spotlightActive, onClose, onDestinationSelect }) {
  const [radius, setRadius] = useState(0.05);
  const [unit, setUnit] = useState('km');
  const [amenities, setAmenities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedAmenity, setSelectedAmenity] = useState(null);
  const [commuteTimes, setCommuteTimes] = useState(null);
  const [activeTransport, setActiveTransport] = useState(null);
  const [expanded, setExpanded] = useState(true);
  const [destinationInput, setDestinationInput] = useState('');
  const [savedPlaces, setSavedPlaces] = useState([]);
  const [buyerLead, setBuyerLead] = useState(null);
  const [savingPlace, setSavingPlace] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [panel, setPanel] = useState('navigate');
  const [selectedDestination, setSelectedDestination] = useState(null);
  const [routeDistances, setRouteDistances] = useState(null);
  const [routeGeometries, setRouteGeometries] = useState(null);

  const overlayRef = useRef(null);
  const rafRef = useRef(null);
  const amenityEntitiesRef = useRef([]);
  const navEntitiesRef = useRef([]);
  const circleRef = useRef(null);

  const radiusInMeters = radiusToMeters(radius, unit);
  const radiusStops = useMemo(() => radiusStopsForUnit(unit), [unit]);
  const radiusSliderIndex = Math.max(0, radiusStops.indexOf(radius));

  const handleUnitChange = (newUnit) => {
    if (newUnit === unit) return;
    const meters = radiusToMeters(radius, unit);
    setRadius(snapRadiusToUnit(meters, newUnit));
    setUnit(newUnit);
  };
  const fromAddress = showcase?.address || showcase?.title || 'This listing';

  const loadBuyerPlaces = useCallback(async () => {
    if (!showcase?.id) return;
    const me = await base44.auth.me().catch(() => null);
    if (!me?.email) return;

    if (showcase.id.startsWith('demo-showcase')) {
      setSavedPlaces(loadDemoEverydayPlaces(me.email, showcase.id));
      setBuyerLead(null);
      return;
    }

    try {
      const leads = await base44.entities.BuyerLead.filter({ email: me.email, showcase_id: showcase.id });
      const lead = leads[0] || null;
      setBuyerLead(lead);
      setSavedPlaces(getEverydayPlacesForShowcase(lead, showcase.id));
    } catch {
      setBuyerLead(null);
      setSavedPlaces([]);
    }
  }, [showcase?.id]);

  useEffect(() => {
    loadBuyerPlaces();
  }, [loadBuyerPlaces]);

  // ── Spotlight overlay via DOM radial-gradient ────────────────────────────
  // This works regardless of tileset type (Google Photorealistic tiles don't
  // support per-feature styling, so we overlay a CSS mask on the canvas instead).

  const updateOverlay = useCallback(() => {
    if (!viewer || viewer.isDestroyed?.() || !showcase?.lat || !showcase?.lng) return;
    if (!overlayRef.current) return;

    const scene = viewer.scene;
    const canvas = scene.canvas;

    // Project the property's world position to screen coordinates
    let Cesium;
    try { Cesium = window._CesiumRef; } catch { return; }
    if (!Cesium) return;

    const propertyAlt = showcase.elevation_offset || 0;
    const centerCartesian = Cesium.Cartesian3.fromDegrees(showcase.lng, showcase.lat, propertyAlt);
    const toWindow = Cesium.SceneTransforms.wgs84ToWindowCoordinates
      || Cesium.SceneTransforms.worldToWindowCoordinates;
    const screenPos = toWindow && toWindow(scene, centerCartesian);

    if (!screenPos) return;

    const rect = canvas.getBoundingClientRect();
    const css = canvasToCss(canvas, rect, screenPos.x, screenPos.y);

    // Building-only: pad radius for elevated listings so the model stays inside the hole.
    const elevPad = Math.max(0, propertyAlt) * 0.5;
    const metersRadius = radiusInMeters > 0 ? radiusInMeters : BUILDING_ONLY_RADIUS_M + elevPad;
    let spotPx = metersToScreenRadius(Cesium, scene, centerCartesian, metersRadius, screenPos);
    const minSpotPx = MIN_SPOTLIGHT_PX / css.scale;
    if (spotPx == null || !Number.isFinite(spotPx) || spotPx <= 0) {
      spotPx = minSpotPx;
    } else if (radiusInMeters === 0) {
      spotPx = Math.max(minSpotPx, spotPx);
    }

    const cssSpotR = spotPx * css.scale;

    // Position overlay to cover the Cesium canvas exactly
    const overlay = overlayRef.current;
    overlay.style.left = rect.left + 'px';
    overlay.style.top = rect.top + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';

    // Pixel-based gradient (not %) so radius tracks projected meters 1:1 on screen
    overlay.style.background = `radial-gradient(circle ${cssSpotR.toFixed(1)}px at ${css.x.toFixed(1)}px ${css.y.toFixed(1)}px, transparent 0%, transparent 100%, rgba(0,0,0,0.72) 135%)`;
  }, [viewer, showcase, radiusInMeters]);

  // Start/stop the per-frame update loop
  useEffect(() => {
    if (!viewer || viewer.isDestroyed?.() || !spotlightActive) {
      if (overlayRef.current) overlayRef.current.style.display = 'none';
      return;
    }

    if (overlayRef.current) overlayRef.current.style.display = 'block';

    // Store Cesium reference globally so updateOverlay can access it synchronously
    import('cesium').then(Cesium => {
      window._CesiumRef = Cesium.default || Cesium;
      updateOverlay();
    });

    const onPostRender = () => updateOverlay();
    viewer.scene.postRender.addEventListener(onPostRender);

    return () => {
      if (!viewer.isDestroyed?.()) {
        viewer.scene.postRender.removeEventListener(onPostRender);
      }
      if (overlayRef.current) overlayRef.current.style.display = 'none';
    };
  }, [viewer, spotlightActive, updateOverlay]);

  // Update overlay whenever radius changes
  useEffect(() => {
    updateOverlay();
    // Also draw/remove the outline circle entity
    updateCircleEntity();
  }, [radiusInMeters]);

  const updateCircleEntity = async () => {
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');
    if (circleRef.current) {
      viewer.entities.remove(circleRef.current);
      circleRef.current = null;
    }
    if (radiusInMeters > 0 && showcase?.lat && showcase?.lng) {
      const center = Cesium.Cartesian3.fromDegrees(showcase.lng, showcase.lat);
      const r = Math.max(radiusInMeters, 50);
      circleRef.current = viewer.entities.add({
        id: '__neighborhood_circle__',
        position: center,
        ellipse: {
          semiMajorAxis: r,
          semiMinorAxis: r,
          material: new Cesium.ColorMaterialProperty(Cesium.Color.TRANSPARENT),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString('#1d4ed8'),
          outlineWidth: 4,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          zIndex: 10,
        },
      });
    }
  };

  // Cleanup entities on unmount
  useEffect(() => {
    return () => {
      cleanupCesium();
    };
  }, []);

  const cleanupCesium = () => {
    if (!viewer || viewer.isDestroyed?.()) return;
    if (circleRef.current) { viewer.entities.remove(circleRef.current); circleRef.current = null; }
    amenityEntitiesRef.current.forEach(e => viewer.entities.remove(e));
    amenityEntitiesRef.current = [];
    navEntitiesRef.current.forEach(e => viewer.entities.remove(e));
    navEntitiesRef.current = [];
  };

  const cleanupNavEntities = () => {
    if (!viewer || viewer.isDestroyed?.()) return;
    navEntitiesRef.current.forEach(e => viewer.entities.remove(e));
    navEntitiesRef.current = [];
  };

  // Plot amenity pins on map
  const plotAmenities = async (data) => {
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');
    amenityEntitiesRef.current.forEach(e => viewer.entities.remove(e));
    amenityEntitiesRef.current = [];

    data.forEach(a => {
      if (!a.lat || !a.lng) return;
      const canvas = document.createElement('canvas');
      canvas.width = 36; canvas.height = 44;
      const ctx = canvas.getContext('2d');
      ctx.beginPath();
      ctx.arc(18, 16, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#1e3a5f';
      ctx.fill();
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(resolveAmenityMark(a), 18, 16);
      ctx.beginPath();
      ctx.moveTo(14, 28); ctx.lineTo(18, 40); ctx.lineTo(22, 28);
      ctx.fillStyle = '#1e3a5f';
      ctx.fill();

      const entity = viewer.entities.add({
        id: '__amenity__' + a.key + '_' + Math.random(),
        position: Cesium.Cartesian3.fromDegrees(a.lng, a.lat, 0),
        billboard: {
          image: canvas,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          scale: 1.0,
        },
        label: {
          text: a.name,
          font: '11px Inter, sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -48),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString('#0f172a').withAlpha(0.8),
          backgroundPadding: new Cesium.Cartesian2(5, 3),
        },
      });
      amenityEntitiesRef.current.push(entity);
    });
  };

  const fetchAmenities = async () => {
    if (!showcase?.lat || !showcase?.lng) return;
    setLoading(true);
    setAmenities([]);
    setSelectedAmenity(null);
    setCommuteTimes(null);
    setActiveTransport(null);

    const radiusLabel = formatRadiusForPrompt(radius, unit);
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a local area expert. For the property at coordinates lat=${showcase.lat}, lng=${showcase.lng} (address: ${showcase.address || 'unknown'}), list nearby amenities within a ${radiusLabel} radius.

For each amenity type, return up to 3 nearby examples with realistic approximate coordinates near the property.

Return JSON with an array of amenity objects. Each object should have:
- key: amenity type (one of: school, subway, bus_stop, hospital, grocery, post_office, bank, park, restaurant, pharmacy)
- name: specific name of the place
- mark: short 1–2 letter code for the amenity type (e.g. Sc, Su, Bu, H, G, P, Bk, Pk, R, Ph — match the type, not the place name)
- lat: approximate latitude (close to property, within ${radiusLabel})
- lng: approximate longitude
- distance_m: estimated distance in meters
- walk_min: estimated walking minutes
- transit_min: estimated transit minutes
- bike_min: estimated biking minutes
- drive_min: estimated driving minutes`,
      response_json_schema: {
        type: 'object',
        properties: {
          amenities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                key: { type: 'string' },
                name: { type: 'string' },
                mark: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                distance_m: { type: 'number' },
                walk_min: { type: 'number' },
                transit_min: { type: 'number' },
                bike_min: { type: 'number' },
                drive_min: { type: 'number' },
              }
            }
          }
        }
      }
    });

    const data = result?.amenities || [];
    setAmenities(data);
    await plotAmenities(data);
    setLoading(false);
  };

  const plotDestinationRoute = async (destination, routeCoordinates = null, { flyCamera = true } = {}) => {
    if (!viewer || viewer.isDestroyed?.() || !showcase?.lat || !showcase?.lng) return;
    const Cesium = await import('cesium');
    cleanupNavEntities();

    const fromLat = showcase.lat;
    const fromLng = showcase.lng;
    const toLat = destination.lat;
    const toLng = destination.lng;

    const pinCanvas = document.createElement('canvas');
    pinCanvas.width = 40; pinCanvas.height = 50;
    const ctx = pinCanvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(20, 18, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(15, 32); ctx.lineTo(20, 48); ctx.lineTo(25, 32);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(destination.mark || '·', 20, 18);

    const destPin = viewer.entities.add({
      id: '__nav_dest_pin__',
      position: Cesium.Cartesian3.fromDegrees(toLng, toLat, 0),
      billboard: {
        image: pinCanvas,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        scale: 1.2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: {
        text: destination.name,
        font: 'bold 12px Inter, sans-serif',
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -58),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        showBackground: true,
        backgroundColor: Cesium.Color.fromCssColorString('#ef4444').withAlpha(0.9),
        backgroundPadding: new Cesium.Cartesian2(8, 4),
      },
    });
    navEntitiesRef.current.push(destPin);

    const lineCoords = routeCoordinates?.length
      ? routeCoordinates.flatMap(([lng, lat]) => [lng, lat])
      : [fromLng, fromLat, toLng, toLat];

    addRainbowRouteLines(viewer, Cesium, lineCoords, navEntitiesRef.current);

    if (!flyCamera) return;

    const midIdx = Math.floor(lineCoords.length / 4);
    const midLng = lineCoords[midIdx] ?? (fromLng + toLng) / 2;
    const midLat = lineCoords[midIdx + 1] ?? (fromLat + toLat) / 2;
    const distDeg = Math.sqrt(Math.pow(toLat - fromLat, 2) + Math.pow(toLng - fromLng, 2));
    const altitude = Math.max(400, distDeg * 120000);

    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(midLng, midLat - distDeg * 0.15, altitude),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-45),
        roll: 0,
      },
      duration: 2,
      easingFunction: Cesium.EasingFunction.QUARTIC_IN_OUT,
    });
  };

  const updateRoutePolyline = async (routeCoordinates) => {
    if (!viewer || viewer.isDestroyed?.() || !routeCoordinates?.length) return;
    const Cesium = await import('cesium');
    navEntitiesRef.current = removeRouteLineEntities(viewer, navEntitiesRef.current);
    const lineCoords = routeCoordinates.flatMap(([lng, lat]) => [lng, lat]);
    addRainbowRouteLines(viewer, Cesium, lineCoords, navEntitiesRef.current);
  };

  const applyRouteToMap = async (destination, { lat, lng, name, mark }) => {
    const from = { lat: showcase.lat, lng: showcase.lng };
    const to = { lat, lng };
    const routes = await planCommuteRoutes(from, to);
    const mode = 'car';
    await plotDestinationRoute(
      { name, mark, lat, lng },
      routes.geometries?.[mode] || routes.geometry,
    );
    setCommuteTimes(routes.commute);
    setRouteDistances(routes.distances);
    setRouteGeometries(routes.geometries);
    transportSwitchRef.current = false;
    setActiveTransport(mode);
    setSelectedAmenity({
      name,
      mark,
      lat,
      lng,
      drive_min: routes.commute.car,
      transit_min: routes.commute.transit,
      bike_min: routes.commute.bike,
      walk_min: routes.commute.walk,
    });
    return routes;
  };

  const planRouteForDestination = async (dest, { persist = true } = {}) => {
    if (!dest?.lat || !dest?.lng) return null;
    if (!showcase?.lat || !showcase?.lng) {
      setPlaceError('This listing needs a map location before routes can be planned.');
      return null;
    }

    setSavingPlace(true);
    setPlaceError('');
    const typeMeta = EVERYDAY_PLACE_TYPES.find(item => item.id === 'custom');

    try {
      const formattedAddress = dest.address || destinationInput.trim();
      const destinationLabel = dest.label || formattedAddress.split(',')[0].slice(0, 48) || 'Destination';

      const routes = await applyRouteToMap(
        { name: formattedAddress },
        {
          lat: dest.lat,
          lng: dest.lng,
          name: formattedAddress,
          mark: markForPlaceTypeId(typeMeta?.id),
        },
      );

      if (persist) {
        const place = {
          type: 'custom',
          label: destinationLabel,
          destination: formattedAddress,
          from_address: fromAddress,
          lat: dest.lat,
          lng: dest.lng,
          commute: routes.commute,
          updated_at: new Date().toISOString(),
        };
        await persistEverydayPlace(place);
        if (onDestinationSelect) onDestinationSelect(place);
      }

      setDestinationInput(formattedAddress);
      setSelectedDestination(dest);
      return routes;
    } catch {
      setPlaceError('Could not plan that route right now. Please try again.');
      return null;
    } finally {
      setSavingPlace(false);
    }
  };

  const persistEverydayPlace = async (place) => {
    const me = await base44.auth.me().catch(() => null);
    if (!me?.email || !showcase?.id) return;

    if (showcase.id.startsWith('demo-showcase')) {
      const places = upsertDemoEverydayPlace(me.email, showcase.id, place);
      setSavedPlaces(places);
      return;
    }

    const routeKey = routePlanKeyForType(place.type);
    const destinationsPayload = upsertEverydayPlace(buyerLead, showcase.id, place);

    if (buyerLead?.id) {
      await base44.entities.BuyerLead.update(buyerLead.id, {
        everyday_destinations: destinationsPayload,
        ...(routeKey ? { route_plans: incrementRoutePlanCount(buyerLead.route_plans, routeKey) } : {}),
        neighborhood_exploration_duration: (buyerLead.neighborhood_exploration_duration || 0) + 30,
        last_activity: new Date().toISOString(),
      });
      const updatedLead = {
        ...buyerLead,
        everyday_destinations: destinationsPayload,
        route_plans: routeKey
          ? incrementRoutePlanCount(buyerLead.route_plans, routeKey)
          : buyerLead.route_plans,
      };
      setBuyerLead(updatedLead);
      setSavedPlaces(getEverydayPlacesForShowcase(updatedLead, showcase.id));
      return;
    }

    const now = new Date().toISOString();
    const created = await base44.entities.BuyerLead.create({
      lead_name: me.full_name || me.email,
      email: me.email,
      showcase_id: showcase.id,
      property_viewed: showcase.title,
      everyday_destinations: destinationsPayload,
      route_plans: routeKey ? incrementRoutePlanCount({}, routeKey) : {},
      neighborhood_exploration_duration: 30,
      buyer_intent_score: 30,
      status: 'Engaged',
      first_visit_at: now,
      last_activity: now,
      number_of_visits: 1,
    });
    setBuyerLead(created);
    setSavedPlaces(getEverydayPlacesForShowcase(created, showcase.id));
  };

  const handlePlanEverydayRoute = async () => {
    if (!destinationInput.trim()) return;

    let dest = selectedDestination;
    if (!dest?.lat || !dest?.lng) {
      dest = await geocodeAddress(destinationInput.trim());
    }
    if (!dest?.lat || !dest?.lng) {
      setPlaceError('Could not locate that destination. Pick a suggestion or try a full address.');
      return;
    }

    await planRouteForDestination(dest);
  };

  const handleAutocompletePick = async (item) => {
    setSelectedDestination(item);
    await planRouteForDestination(item);
  };

  const handleSelectSavedPlace = async (place) => {
    const typeMeta = EVERYDAY_PLACE_TYPES.find(item => item.id === place.type) || EVERYDAY_PLACE_TYPES[0];
    await applyRouteToMap(
      { name: place.destination },
      {
        lat: place.lat,
        lng: place.lng,
        name: place.destination,
        mark: markForPlaceTypeId(typeMeta?.id),
      },
    );
    setDestinationInput(place.destination);
    setSelectedDestination({
      id: place.destination,
      label: place.label,
      address: place.destination,
      lat: place.lat,
      lng: place.lng,
    });
  };

  const handleSelectAmenity = async (amenity) => {
    await applyRouteToMap(
      { name: amenity.name },
      {
        lat: amenity.lat,
        lng: amenity.lng,
        name: amenity.name,
        mark: resolveAmenityMark(amenity),
      },
    );
    setDestinationInput(amenity.name);
    setSelectedDestination({
      id: amenity.name,
      label: amenity.name,
      address: amenity.name,
      lat: amenity.lat,
      lng: amenity.lng,
    });
    if (onDestinationSelect) onDestinationSelect(amenity);
  };

  const transportSwitchRef = useRef(false);

  const clearPlannedRoute = () => {
    cleanupNavEntities();
    transportSwitchRef.current = false;
    setSelectedAmenity(null);
    setCommuteTimes(null);
    setActiveTransport(null);
    setRouteDistances(null);
    setRouteGeometries(null);
    setDestinationInput('');
    setSelectedDestination(null);
    setPlaceError('');
  };

  useEffect(() => {
    if (!selectedAmenity || !activeTransport || !routeGeometries) return;
    if (!transportSwitchRef.current) return;
    const geometry = routeGeometries[activeTransport];
    if (!geometry?.length) return;
    updateRoutePolyline(geometry);
  }, [activeTransport, routeGeometries, selectedAmenity]);

  const groupedAmenities = AMENITY_TYPES.map(type => ({
    ...type,
    items: amenities.filter(a => a.key === type.key),
  })).filter(g => g.items.length > 0);

  const commuteFooter = selectedAmenity && commuteTimes && (
    <div className="rounded-xl border border-emerald-400/40 bg-gradient-to-b from-emerald-500/15 via-emerald-950/30 to-black/50 overflow-hidden shrink-0 shadow-lg shadow-black/40">
      <div className="px-3 py-2.5 border-b border-emerald-400/25 flex items-center gap-2">
        <Route className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-wide leading-snug flex-1 min-w-0">
          Commute to {selectedAmenity.name}
        </p>
        {routeDistances?.[activeTransport] != null && (
          <span className="text-[10px] font-bold text-white tabular-nums shrink-0">
            {formatDistanceForUnit(routeDistances[activeTransport], unit)}
          </span>
        )}
        <button
          type="button"
          onClick={clearPlannedRoute}
          className="p-1 rounded-md text-white/45 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          aria-label="Clear route and plan a new destination"
          title="Clear route"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5 p-2.5">
        {TRANSPORT_MODES.map(mode => {
          const Icon = mode.icon;
          const mins = commuteTimes[mode.key];
          const isActive = activeTransport === mode.key;
          const compactTime = formatCommuteTime(mins);
          return (
            <button
              key={mode.key}
              type="button"
              onClick={() => {
                transportSwitchRef.current = true;
                setActiveTransport(mode.key);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-0.5 min-h-[76px] transition-all cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/25 border-2 border-primary shadow-inner shadow-emerald-900/30'
                  : 'bg-white/5 hover:bg-white/10 border border-white/10'
              }`}
              aria-label={`${mode.label} commute${mins != null ? `: ${mins} minutes` : ''}`}
              aria-pressed={isActive}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-emerald-200' : 'text-white/40'}`} />
              {isActive && compactTime && (
                <span className="text-base font-bold leading-none tabular-nums text-white">
                  {compactTime}
                </span>
              )}
              <span className={`text-[10px] font-semibold leading-none ${isActive ? 'text-white' : 'text-white/45'}`}>
                {mode.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* DOM spotlight overlay — always rendered when spotlightActive, covers the Cesium canvas */}
      <div
        ref={overlayRef}
        style={{
          position: 'fixed',
          pointerEvents: 'none',
          zIndex: 5,
          display: 'none',
          transition: 'background 0.3s ease',
        }}
      />

      {/* Explorer panel — only shown when open (neighborhood tab active) */}
      {open && (
        <div className="absolute left-4 top-16 bottom-32 z-30 w-[min(calc(100vw-2rem),24rem)] sm:w-96 flex flex-col gap-2 pointer-events-none">
          <div className="bg-black/85 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden pointer-events-auto" style={{ maxHeight: '100%' }}>
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4 text-teal-300" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-white block leading-tight">Neighborhood Explorer</span>
                    <span className="text-[10px] text-white/45">Explore nearby · Plan commutes on the map</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setExpanded(e => !e)} className="p-1 text-white/40 hover:text-white">
                    {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  <button onClick={onClose} className="p-1 text-white/40 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {expanded && (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white/70">Search radius</span>
                    <div className="flex items-center gap-1 bg-white/10 rounded-lg p-0.5">
                      {['km', 'mi'].map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => handleUnitChange(u)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${unit === u ? 'bg-blue-500 text-white' : 'text-white/50 hover:text-white'}`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={radiusStops.length - 1}
                      step={1}
                      value={radiusSliderIndex}
                      onChange={e => setRadius(radiusStops[Number(e.target.value)])}
                      className="flex-1 accent-blue-500 cursor-pointer"
                    />
                    <span className="text-sm font-bold text-white w-24 text-right shrink-0">
                      {formatRadiusLabel(radius, unit)}
                    </span>
                  </div>
                </div>
              )}

              {expanded && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {PANELS.map(({ id, label, icon: Icon, hint }) => {
                    const active = panel === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setPanel(id);
                          if (id === 'explore' && radius > 0) fetchAmenities();
                        }}
                        className={`rounded-xl px-3 py-2.5 text-left transition-all border-2 ${
                          active
                            ? 'border-primary bg-white/5 shadow-sm'
                            : 'border-transparent bg-white/5 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-white/40'}`} />
                          <span className={`text-[11px] font-bold leading-tight ${active ? 'text-white' : 'text-white/55'}`}>{label}</span>
                        </div>
                        <p className={`text-[9px] mt-1 leading-snug ${active ? 'text-white/50' : 'text-white/30'}`}>{hint}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {expanded && (
              <>
                {panel === 'navigate' && (
                  <div className="flex flex-col min-h-0 flex-1 overflow-hidden">
                    <div className="flex-1 overflow-y-auto min-h-0">
                      <div className="px-4 py-3 space-y-3">
                        <div className="rounded-xl border border-emerald-400/35 bg-gradient-to-br from-emerald-500/15 via-teal-600/10 to-transparent p-3">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-9 h-9 rounded-full bg-emerald-500/25 border border-emerald-400/40 flex items-center justify-center">
                              <Route className="w-4 h-4 text-emerald-300" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white">Navigation & commute planner</p>
                              <p className="text-[10px] text-white/50">Routes draw on the 3D map with drive, transit, bike & walk times</p>
                            </div>
                          </div>

                          <div className="space-y-2 mb-3">
                            <div className="rounded-lg bg-black/35 border border-white/10 px-3 py-2.5">
                              <p className="text-[9px] font-bold text-emerald-300/70 uppercase tracking-wider mb-1">From · Home</p>
                              <div className="flex items-start gap-1.5">
                                <Home className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                                <p className="text-xs text-white/85 leading-snug">{fromAddress}</p>
                              </div>
                            </div>

                            <div className="flex justify-center text-emerald-400/80">
                              <Navigation className="w-4 h-4 rotate-90" aria-hidden />
                            </div>

                            <div className="rounded-lg bg-black/35 border border-emerald-400/25 px-3 py-2.5">
                              <p className="text-[9px] font-bold text-emerald-300/70 uppercase tracking-wider mb-1.5">To · Destination</p>
                              <AddressAutocompleteInput
                                value={destinationInput}
                                onChange={(text) => {
                                  setDestinationInput(text);
                                  setPlaceError('');
                                }}
                                onSelect={setSelectedDestination}
                                onPick={handleAutocompletePick}
                                onKeyDown={e => { if (e.key === 'Enter' && !e.defaultPrevented) handlePlanEverydayRoute(); }}
                                placeholder="Search a place, e.g. Vietnamese pho..."
                                proximity={showcase?.lat != null ? { lat: showcase.lat, lng: showcase.lng } : null}
                                distanceUnit={unit}
                                inputClassName="w-full min-w-0 bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none pr-7 py-0.5"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {QUICK_DESTINATIONS.map((dest) => (
                              <button
                                key={dest}
                                type="button"
                                onClick={() => {
                                  setDestinationInput(dest);
                                  setSelectedDestination(null);
                                }}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors ${
                                  destinationInput === dest
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-white/10 text-white/65 hover:bg-white/15 hover:text-white'
                                }`}
                              >
                                {dest}
                              </button>
                            ))}
                          </div>

                          {placeError && (
                            <p className="text-[11px] text-red-300 mb-2">{placeError}</p>
                          )}

                          <button
                            type="button"
                            onClick={handlePlanEverydayRoute}
                            disabled={savingPlace || !destinationInput.trim()}
                            className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/30 px-3"
                          >
                            {savingPlace
                              ? <><Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> Drawing route...</>
                              : <><Navigation className="w-3.5 h-3.5 shrink-0" /> Plan Route on Map</>}
                          </button>
                          <p className="text-[9px] text-center text-white/35 mt-2">Saved to your buyer profile for this listing</p>
                        </div>

                        {savedPlaces.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-bold text-white/45 uppercase tracking-wider">Your saved routes</p>
                            {savedPlaces.map(place => {
                              const typeMeta = EVERYDAY_PLACE_TYPES.find(item => item.id === place.type);
                              const driveMin = place.commute?.car;
                              return (
                                <button
                                  key={`${place.type}-${place.destination}`}
                                  type="button"
                                  onClick={() => handleSelectSavedPlace(place)}
                                  className="w-full text-left px-3 py-2.5 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-400/30 transition-colors"
                                >
                                  <div className="flex items-center gap-2">
                                    <MarkBadge mark={markForPlaceTypeId(typeMeta?.id ?? place.type)} />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-semibold text-white truncate">{place.label}</p>
                                      <p className="text-[10px] text-white/45 truncate">{place.destination}</p>
                                    </div>
                                    {driveMin != null && (
                                      <span className="shrink-0 text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded-md">
                                        {driveMin}m drive
                                      </span>
                                    )}
                                    <Navigation className="w-3.5 h-3.5 text-emerald-400/60 shrink-0" />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {!selectedAmenity && savedPlaces.length === 0 && (
                          <div className="py-4 text-center">
                            <Route className="w-8 h-8 text-emerald-400/40 mx-auto mb-2" />
                            <p className="text-xs text-white/50 leading-relaxed">
                              Enter where you go day-to-day — work, school, or errands — and we&apos;ll plot the route on the map with commute times.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {commuteFooter && (
                      <div className="shrink-0 px-4 pb-4 pt-2 border-t border-white/10 bg-black/40">
                        {commuteFooter}
                      </div>
                    )}
                  </div>
                )}

                {panel === 'explore' && (
                  <div className="flex flex-col min-h-0 flex-1 overflow-hidden">
                    {loading ? (
                      <div className="flex-1 flex flex-col items-center justify-center gap-2 px-4 py-10">
                        <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                        <p className="text-xs text-white/50">Scanning nearby places...</p>
                      </div>
                    ) : amenities.length > 0 ? (
                      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
                        {groupedAmenities.map(group => (
                          <div key={group.key}>
                            <div className="flex items-center gap-1.5 mb-1">
                              <MarkBadge mark={group.mark} className="w-6 h-6 text-[9px]" />
                              <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider">{group.label}</span>
                            </div>
                            {group.items.map((item, i) => (
                              <button
                                key={i}
                                onClick={() => {
                                  handleSelectAmenity(item);
                                  setPanel('navigate');
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl mb-1 transition-all ${selectedAmenity === item ? 'bg-blue-500/30 border border-blue-400/40' : 'bg-white/5 hover:bg-white/10 border border-transparent'}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs text-white font-medium truncate">{item.name}</span>
                                  <span className="text-[10px] text-white/40 shrink-0 flex items-center gap-1">
                                    {item.distance_m < 1000 ? `${item.distance_m}m` : `${(item.distance_m / 1000).toFixed(1)}km`}
                                    <Navigation className="w-3 h-3 text-emerald-400/70" />
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex-1 px-4 py-5 text-center text-white/35 text-xs leading-relaxed">
                        {radius === 0
                          ? 'Building spotlight on. Widen the search radius above to discover nearby places.'
                          : 'No nearby places found in this radius. Try widening your search or tap Nearby Places again.'}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}