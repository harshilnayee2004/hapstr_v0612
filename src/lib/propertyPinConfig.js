/**
 * Pure (Cesium-injected) config for the HapSTR listing pin, shared by the upload map and the
 * public/share map via cesiumPropertyPin.js. Kept free of '@/' imports so it is unit-testable.
 *
 * Contract: the pin TIP (bottom-centre of the image) sits exactly on the listing's lng/lat,
 * on the photorealistic 3D tile surface — never offset by the 3D model's elevation_offset.
 */

/** On-screen pin size in CSS pixels (the image is drawn at 2× and scaled down by width/height). */
export const PROPERTY_PIN_SCREEN_HEIGHT_PX = 36;
export const PROPERTY_PIN_SCREEN_WIDTH_PX = 28;
/** The pin tip is drawn this many px above the image bottom: half of the 2px round-joined white stroke. */
export const PROPERTY_PIN_STROKE_HALF_PX = 1;

/** Pin world position. Coordinate order is (lng, lat) — Cesium's fromDegrees takes longitude first. */
export function propertyPinCartesian(Cesium, lng, lat, height = 0) {
  return Cesium.Cartesian3.fromDegrees(Number(lng), Number(lat), Number.isFinite(height) ? height : 0);
}

/**
 * Follow the 3D-tile surface continuously (survives LOD refinement and camera moves) when the
 * browser supports it; otherwise rely on the sampled height baked into the position.
 */
export function propertyPinHeightReference(Cesium, viewer) {
  const HR = Cesium.HeightReference;
  if (HR?.CLAMP_TO_3D_TILE !== undefined && viewer?.scene?.clampToHeightSupported) {
    return HR.CLAMP_TO_3D_TILE;
  }
  return HR.NONE;
}

/** Billboard properties (everything except `image`). One source of truth for create AND update. */
export function propertyPinBillboardProps(Cesium, viewer) {
  return {
    verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
    horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
    heightReference: propertyPinHeightReference(Cesium, viewer),
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    width: PROPERTY_PIN_SCREEN_WIDTH_PX,
    height: PROPERTY_PIN_SCREEN_HEIGHT_PX,
    scale: 1,
    pixelOffset: new Cesium.Cartesian2(0, 0),
    sizeInMeters: false,
    scaleByDistance: undefined,
  };
}
