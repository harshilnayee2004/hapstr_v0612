const SEGMENT_WIDTH = 12;
const HALO_WIDTH = 24;
const CORE_WIDTH = 5;
const ANIMATION_SPEED = 0.45;

function flatCoordsToPairs(lineCoords) {
  const pairs = [];
  for (let i = 0; i < lineCoords.length; i += 2) {
    pairs.push([lineCoords[i], lineCoords[i + 1]]);
  }
  return pairs;
}

function elapsedSeconds(Cesium, time) {
  return Cesium.JulianDate.toDate(time).getTime() / 1000;
}

function animatedRainbowColor(Cesium, baseT, { alpha = 1, speed = ANIMATION_SPEED, lightness = 0.58 } = {}) {
  return new Cesium.CallbackProperty((time) => {
    const hue = (baseT * 0.92 + elapsedSeconds(Cesium, time) * speed) % 1;
    return Cesium.Color.fromHsl(hue, 1.0, lightness, alpha);
  }, false);
}

function pulsingValue(Cesium, base, amplitude, speed) {
  return new Cesium.CallbackProperty((time) => {
    return base + Math.sin(elapsedSeconds(Cesium, time) * speed) * amplitude;
  }, false);
}

export function isRouteLineEntity(entity) {
  const id = entity?.id;
  return id === '__nav_line__'
    || id === '__nav_line_halo__'
    || id === '__nav_line_core__'
    || String(id).startsWith('__nav_line_seg_');
}

/** Draw a flashy animated rainbow route along the planned path. */
export function addRainbowRouteLines(viewer, Cesium, lineCoords, entitySink = []) {
  const pairs = flatCoordsToPairs(lineCoords);
  if (pairs.length < 2) return entitySink;

  const allPositions = Cesium.Cartesian3.fromDegreesArray(lineCoords);

  const halo = viewer.entities.add({
    id: '__nav_line_halo__',
    polyline: {
      positions: allPositions,
      width: pulsingValue(Cesium, HALO_WIDTH, 6, 2.4),
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: pulsingValue(Cesium, 0.5, 0.22, 3.2),
        color: animatedRainbowColor(Cesium, 0, { alpha: 0.72, speed: 0.28, lightness: 0.62 }),
      }),
      clampToGround: true,
    },
  });
  entitySink.push(halo);

  const segmentCount = pairs.length - 1;
  for (let i = 0; i < segmentCount; i += 1) {
    const t = segmentCount <= 1 ? 0 : i / segmentCount;
    const segment = viewer.entities.add({
      id: `__nav_line_seg_${i}__`,
      polyline: {
        positions: Cesium.Cartesian3.fromDegreesArray([
          pairs[i][0], pairs[i][1],
          pairs[i + 1][0], pairs[i + 1][1],
        ]),
        width: pulsingValue(Cesium, SEGMENT_WIDTH, 3, 3.6),
        material: new Cesium.PolylineGlowMaterialProperty({
          glowPower: pulsingValue(Cesium, 0.38, 0.18, 4.5),
          color: animatedRainbowColor(Cesium, t, { alpha: 1, speed: ANIMATION_SPEED, lightness: 0.6 }),
        }),
        clampToGround: true,
      },
    });
    entitySink.push(segment);
  }

  const core = viewer.entities.add({
    id: '__nav_line_core__',
    polyline: {
      positions: allPositions,
      width: pulsingValue(Cesium, CORE_WIDTH, 1.2, 5),
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.12,
        color: new Cesium.CallbackProperty((time) => {
          const pulse = 0.82 + Math.sin(elapsedSeconds(Cesium, time) * 6) * 0.18;
          return Cesium.Color.fromBytes(255, 255, 255, Math.round(255 * pulse));
        }, false),
      }),
      clampToGround: true,
    },
  });
  entitySink.push(core);

  return entitySink;
}

export function removeRouteLineEntities(viewer, entityRefs) {
  const remaining = [];
  entityRefs.forEach((entity) => {
    if (isRouteLineEntity(entity)) {
      viewer.entities.remove(entity);
    } else {
      remaining.push(entity);
    }
  });
  return remaining;
}
