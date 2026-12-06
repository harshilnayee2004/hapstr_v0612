/**
 * HapSTR listing map pin — shared by upload flow (ListingUploadMap) and public/share map (PublicCesiumScene).
 * Tip (bottom-center of the canvas) anchors at the listing lat/lng on the 3D tile surface.
 */
import { sampleGroundAltitude } from '@/lib/cesiumPlacement';
import {
  PROPERTY_PIN_SCREEN_HEIGHT_PX,
  PROPERTY_PIN_SCREEN_WIDTH_PX,
  PROPERTY_PIN_STROKE_HALF_PX,
  propertyPinBillboardProps,
  propertyPinCartesian,
} from '@/lib/propertyPinConfig';

export { PROPERTY_PIN_SCREEN_HEIGHT_PX, PROPERTY_PIN_SCREEN_WIDTH_PX };

export function createPropertyPinCanvas() {
  // Navy 28×36 pin, 2px white stroke, no glow. Drawn at 2× for crisp edges on retina.
  const W = PROPERTY_PIN_SCREEN_WIDTH_PX;
  const H = PROPERTY_PIN_SCREEN_HEIGHT_PX;
  const S = 2;
  const cx = W / 2;
  // Outer edge of the round-joined stroke lands exactly on the image bottom, i.e. on the anchor point.
  const tipY = H - PROPERTY_PIN_STROKE_HALF_PX;
  const headR = 11;
  const headCy = headR + 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = W * S;
  canvas.height = H * S;
  const ctx = canvas.getContext('2d');
  ctx.scale(S, S);

  ctx.beginPath();
  ctx.arc(cx, headCy, headR, Math.PI, 0);
  ctx.lineTo(cx + headR * 0.42, headCy + headR * 0.55);
  ctx.lineTo(cx, tipY);
  ctx.lineTo(cx - headR * 0.42, headCy + headR * 0.55);
  ctx.closePath();
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, headCy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  return canvas;
}

/** Billboard options shared by listing upload + public share map pins. */
export function propertyPinBillboardOptions(Cesium, image, viewer) {
  return { image: image || createPropertyPinCanvas(), ...propertyPinBillboardProps(Cesium, viewer) };
}

/** Re-apply the full anchor/height config to an existing billboard (same props as creation). */
function applyPropertyPinBillboard(Cesium, billboard, image, viewer) {
  if (!billboard) return;
  billboard.image = image;
  Object.assign(billboard, propertyPinBillboardProps(Cesium, viewer));
}

/**
 * World position for the pin tip at (lng, lat) on photorealistic tiles / terrain.
 * Geographic pin only — does not apply model elevation_offset (that affects the 3D model, not the map pin).
 */
export async function resolvePropertyPinPosition(Cesium, viewer, lng, lat) {
  const groundAlt = await sampleGroundAltitude(Cesium, viewer, lng, lat);
  if (viewer?.isDestroyed?.()) return null;
  return propertyPinCartesian(Cesium, lng, lat, groundAlt);
}

/**
 * Create or update a listing pin entity; returns the Cartesian position used (pin tip).
 */
export async function syncPropertyPinEntity(Cesium, viewer, {
  entityId,
  lng,
  lat,
  properties = undefined,
}) {
  if (!viewer || viewer.isDestroyed?.()) return null;
  const latN = Number(lat);
  const lngN = Number(lng);
  if (!Number.isFinite(latN) || !Number.isFinite(lngN)) return null;

  const unitPosition = await resolvePropertyPinPosition(Cesium, viewer, lngN, latN);
  if (!unitPosition || viewer.isDestroyed?.()) return null;

  const image = createPropertyPinCanvas();
  let pin = viewer.entities.getById(entityId);
  if (!pin) {
    pin = viewer.entities.add({
      id: entityId,
      position: new Cesium.ConstantPositionProperty(unitPosition),
      billboard: propertyPinBillboardOptions(Cesium, image, viewer),
      properties,
    });
    return unitPosition;
  }

  pin.position = new Cesium.ConstantPositionProperty(unitPosition);
  applyPropertyPinBillboard(Cesium, pin.billboard, image, viewer);
  if (properties !== undefined) pin.properties = properties;

  return unitPosition;
}

let pinImageCache;
export function getPropertyPinImage() {
  if (!pinImageCache) pinImageCache = createPropertyPinCanvas();
  return pinImageCache;
}

/** Immediate pin move (map drag) — position already includes mesh height from the pick. */
export function setPropertyPinCartesian(Cesium, viewer, entityId, cartesian, properties) {
  if (!viewer || viewer.isDestroyed?.() || !cartesian) return;
  const image = getPropertyPinImage();
  let pin = viewer.entities.getById(entityId);
  if (!pin) {
    viewer.entities.add({
      id: entityId,
      position: new Cesium.ConstantPositionProperty(cartesian),
      billboard: propertyPinBillboardOptions(Cesium, image, viewer),
      properties,
    });
    return;
  }
  pin.position = new Cesium.ConstantPositionProperty(cartesian);
  applyPropertyPinBillboard(Cesium, pin.billboard, image, viewer);
}

/**
 * Re-sample pin height after 3D tiles refine (initial load + later LOD updates).
 */
export function attachPropertyPinHeightReloader(viewer, tileset, resample) {
  if (!viewer || viewer.isDestroyed?.() || typeof resample !== 'function') {
    return () => {};
  }

  let disposed = false;
  let debounceTimer = null;
  const schedule = () => {
    if (disposed) return;
    if (debounceTimer != null) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      debounceTimer = null;
      if (!disposed) resample();
    }, 120);
  };

  schedule();

  const cleanup = [];
  if (tileset?.allTilesLoaded?.addEventListener) {
    const onLoaded = () => schedule();
    tileset.allTilesLoaded.addEventListener(onLoaded);
    cleanup.push(() => tileset.allTilesLoaded.removeEventListener(onLoaded));
  }
  if (tileset?.tileLoad?.addEventListener) {
    const onTileLoad = () => schedule();
    tileset.tileLoad.addEventListener(onTileLoad);
    cleanup.push(() => tileset.tileLoad.removeEventListener(onTileLoad));
  }

  return () => {
    disposed = true;
    if (debounceTimer != null) window.clearTimeout(debounceTimer);
    cleanup.forEach((fn) => fn());
  };
}