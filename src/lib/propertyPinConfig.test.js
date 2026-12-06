import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PROPERTY_PIN_SCREEN_HEIGHT_PX,
  PROPERTY_PIN_SCREEN_WIDTH_PX,
  PROPERTY_PIN_STROKE_HALF_PX,
  propertyPinBillboardProps,
  propertyPinCartesian,
  propertyPinHeightReference,
} from './propertyPinConfig.js';

// Minimal stand-in for the Cesium surface the helper touches.
const makeCesium = ({ withClamp = true } = {}) => ({
  VerticalOrigin: { CENTER: 0, BOTTOM: 1, TOP: -1 },
  HorizontalOrigin: { CENTER: 0, LEFT: 1 },
  HeightReference: { NONE: 0, CLAMP_TO_GROUND: 1, ...(withClamp ? { CLAMP_TO_3D_TILE: 3 } : {}) },
  Cartesian2: class { constructor(x, y) { this.x = x; this.y = y; } },
  Cartesian3: { fromDegrees: (lng, lat, h) => ({ lng, lat, h }) },
});

test('pin anchors its tip (bottom-centre) on the point with no pixel offset', () => {
  const props = propertyPinBillboardProps(makeCesium(), { scene: { clampToHeightSupported: true } });
  assert.equal(props.verticalOrigin, 1); // BOTTOM
  assert.equal(props.horizontalOrigin, 0); // CENTER
  assert.deepEqual({ x: props.pixelOffset.x, y: props.pixelOffset.y }, { x: 0, y: 0 });
  assert.equal(props.scale, 1);
  assert.equal(props.sizeInMeters, false);
  assert.equal(props.width, PROPERTY_PIN_SCREEN_WIDTH_PX);
  assert.equal(props.height, PROPERTY_PIN_SCREEN_HEIGHT_PX);
  assert.equal(props.disableDepthTestDistance, Number.POSITIVE_INFINITY);
});

test('height reference clamps to the 3D tile surface when supported', () => {
  assert.equal(propertyPinHeightReference(makeCesium(), { scene: { clampToHeightSupported: true } }), 3);
});

test('height reference falls back to NONE (sampled height) when clamping is unsupported', () => {
  assert.equal(propertyPinHeightReference(makeCesium(), { scene: { clampToHeightSupported: false } }), 0);
  assert.equal(propertyPinHeightReference(makeCesium(), null), 0);
  assert.equal(propertyPinHeightReference(makeCesium({ withClamp: false }), { scene: { clampToHeightSupported: true } }), 0);
});

test('coordinates are passed longitude first, latitude second', () => {
  const p = propertyPinCartesian(makeCesium(), '-122.4952', '37.7441', 12.5);
  assert.deepEqual(p, { lng: -122.4952, lat: 37.7441, h: 12.5 });
});

test('missing or invalid height defaults to 0', () => {
  assert.equal(propertyPinCartesian(makeCesium(), 1, 2).h, 0);
  assert.equal(propertyPinCartesian(makeCesium(), 1, 2, NaN).h, 0);
});

test('stroke inset is half the 2px stroke so the outer tip touches the anchor', () => {
  assert.equal(PROPERTY_PIN_STROKE_HALF_PX, 1);
});
