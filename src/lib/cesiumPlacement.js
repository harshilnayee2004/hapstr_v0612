/**
 * Shared property model placement for Cesium map (studio) and buyer/public views.
 * Uses Entity.model positioning to match ListingUploadMap / ListingMapModal.
 */

import { googleMapsApiKey } from '@/lib/addressLookup';
import { resolveCesiumIonAccessToken } from '@/lib/cesiumIonAccess';
import { styleCesiumMapCredits } from '@/lib/cesiumMapStyle';

function googleMapsKeyForCesium() {
  return googleMapsApiKey();
}

/** Load Google photorealistic tiles (Maps key or Ion asset) — never hide commercial notice via CSS. */
export async function loadPhotorealisticTiles(Cesium, viewer, {
  maximumScreenSpaceError = 8,
  hideGlobe = false,
  memoryOptions = {},
  /** Caller-resolved token (env or baked-in fallback); never an empty string. */
  ionToken = '',
} = {}) {
  if (!viewer || viewer.isDestroyed?.()) return null;

  styleCesiumMapCredits(viewer);

  const googleKey = googleMapsKeyForCesium();
  if (googleKey && typeof Cesium.createGooglePhotorealistic3DTileset === 'function') {
    try {
      const tileset = await Cesium.createGooglePhotorealistic3DTileset(googleKey, {
        maximumScreenSpaceError,
        ...memoryOptions,
      });
      if (viewer.isDestroyed?.()) return null;
      viewer.scene.primitives.add(tileset);
      if (hideGlobe) viewer.scene.globe.show = false;
      styleCesiumMapCredits(viewer);
      return tileset;
    } catch {
      // fall through to Ion / OSM
    }
  }

  const token = ionToken || resolveCesiumIonAccessToken();
  if (token) {
    try {
      const tileset = await Cesium.Cesium3DTileset.fromIonAssetId(2275207, {
        maximumScreenSpaceError,
        enableCollision: true,
        ...memoryOptions,
      });
      if (viewer.isDestroyed?.()) return null;

      viewer.scene.primitives.add(tileset);
      if (hideGlobe) viewer.scene.globe.show = false;
      styleCesiumMapCredits(viewer);
      return tileset;
    } catch {
      // fall through
    }
  }

  try {
    const osmBuildings = await Cesium.createOsmBuildingsAsync();
    if (viewer.isDestroyed?.()) return null;
    viewer.scene.primitives.add(osmBuildings);
    return osmBuildings;
  } catch {
    return null;
  }
}

export async function sampleGroundAltitude(Cesium, viewer, lng, lat) {
  const cartographic = Cesium.Cartographic.fromDegrees(lng, lat);
  const positions = [Cesium.Cartographic.clone(cartographic)];

  // Match pin picks against photorealistic mesh when tiles are loaded.
  if (viewer?.scene?.sampleHeightSupported) {
    try {
      const results = await viewer.scene.sampleHeightMostDetailed(positions);
      const sampled = results?.[0];
      if (sampled?.height != null && !Number.isNaN(sampled.height)) {
        return sampled.height;
      }
    } catch {
      // Fall through.
    }
  }

  if (viewer?.scene?.clampToHeightSupported) {
    try {
      const seed = Cesium.Cartographic.toCartesian(cartographic);
      const [clamped] = await viewer.scene.clampToHeightMostDetailed([seed]);
      if (clamped) {
        const carto = Cesium.Cartographic.fromCartesian(clamped);
        if (carto?.height != null && !Number.isNaN(carto.height)) {
          return carto.height;
        }
      }
    } catch {
      // Fall through.
    }
  }

  try {
    const [sampledPos] = await Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, positions);
    return sampledPos?.height || 0;
  } catch {
    return 0;
  }
}

export function buildPropertyPlacement(Cesium, showcase, groundAlt = 0) {
  const elevOffset = showcase.elevation_offset || 0;
  const altitude = groundAlt + elevOffset;
  const unitPosition = Cesium.Cartesian3.fromDegrees(showcase.lng, showcase.lat, altitude);
  const hpr = new Cesium.HeadingPitchRoll(Cesium.Math.toRadians(showcase.rotation || 0), 0, 0);
  const orientation = Cesium.Transforms.headingPitchRollQuaternion(unitPosition, hpr);
  const modelMatrix = Cesium.Transforms.headingPitchRollToFixedFrame(unitPosition, hpr);
  Cesium.Matrix4.multiplyByUniformScale(modelMatrix, showcase.scale || 1, modelMatrix);
  return { unitPosition, orientation, modelMatrix, altitude };
}

export function removePropertyModel(viewer, Cesium, entityId = 'property-model') {
  if (!viewer || viewer.isDestroyed?.()) return;

  const entity = viewer.entities.getById(entityId);
  if (entity) viewer.entities.remove(entity);

  const primitives = viewer.scene.primitives;
  for (let i = primitives.length - 1; i >= 0; i--) {
    const p = primitives.get(i);
    if (p instanceof Cesium.Model && p.id === entityId) {
      primitives.remove(p);
      if (!p.isDestroyed?.()) p.destroy();
    }
  }
}

export function getPropertyModelMatrix(viewer, Cesium, entityId = 'property-model') {
  if (!viewer || viewer.isDestroyed?.()) return null;

  const primitives = viewer.scene.primitives;
  for (let i = 0; i < primitives.length; i++) {
    const p = primitives.get(i);
    if (p instanceof Cesium.Model && p.id === entityId) {
      return Cesium.Matrix4.clone(p.modelMatrix, new Cesium.Matrix4());
    }
  }

  const entity = viewer.entities.getById(entityId);
  if (entity?.computeModelMatrix) {
    return entity.computeModelMatrix(viewer.clock.currentTime, new Cesium.Matrix4());
  }

  return null;
}

/**
 * Place listing model as a Cesium Entity (same transform as alignment modal).
 * Returns the anchor position used for the pin marker.
 */
export async function placePropertyModelEntity(
  Cesium,
  viewer,
  showcase,
  modelUri,
  {
    entityId = 'property-model',
    resolvedType = 'glb',
    silhouetteColor = '#3b82f6',
    silhouetteSize = 4,
  } = {},
) {
  if (!showcase?.lat || !showcase?.lng || !modelUri) return null;

  removePropertyModel(viewer, Cesium, entityId);

  const groundAlt = await sampleGroundAltitude(Cesium, viewer, showcase.lng, showcase.lat);
  if (viewer.isDestroyed?.()) return null;

  const { unitPosition, orientation } = buildPropertyPlacement(Cesium, showcase, groundAlt);

  if (['glb', 'gltf'].includes(resolvedType)) {
    viewer.entities.add({
      id: entityId,
      position: new Cesium.ConstantPositionProperty(unitPosition),
      orientation: new Cesium.ConstantProperty(orientation),
      model: {
        uri: modelUri,
        minimumPixelSize: 48,
        scale: showcase.scale || 1,
        maximumScale: 500,
        shadows: Cesium.ShadowMode.DISABLED,
        silhouetteColor: Cesium.Color.fromCssColorString(silhouetteColor),
        silhouetteSize,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5000),
      },
    });
  } else {
    viewer.entities.add({
      id: entityId,
      position: new Cesium.ConstantPositionProperty(unitPosition),
      orientation: new Cesium.ConstantProperty(orientation),
      box: {
        dimensions: new Cesium.Cartesian3(18, 12, 4),
        material: new Cesium.ColorMaterialProperty(Cesium.Color.fromCssColorString('#3b82f6').withAlpha(0.15)),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString('#3b82f6').withAlpha(0.8),
        outlineWidth: 2,
      },
    });
  }

  return unitPosition;
}

export function placementSignature(showcase) {
  if (!showcase) return '';
  return [
    showcase.id,
    showcase.lat,
    showcase.lng,
    showcase.rotation,
    showcase.scale,
    showcase.elevation_offset,
    showcase.model_url,
    showcase.model_type,
  ].join('|');
}