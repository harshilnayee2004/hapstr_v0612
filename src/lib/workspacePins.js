import * as THREE from 'three';

export const PROPERTY_MODEL_ENTITY_IDS = new Set(['property-model']);
export const DEFAULT_MODEL_PIN_Z = 0;

const AVATAR_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f97316', '#ec4899', '#06b6d4'];

export function pinAvatarColor(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) h += name.charCodeAt(i);
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function isPropertyModelPick(pick) {
  if (!pick) return false;
  if (pick.id === 'property-model') return true;
  const entityId = pick.id?.id;
  return entityId != null && PROPERTY_MODEL_ENTITY_IDS.has(entityId);
}

function getPropertyModelMatrix(modelPick, viewer, Cesium) {
  const model = modelPick?.primitive;
  if (model instanceof Cesium.Model) {
    return Cesium.Matrix4.clone(model.modelMatrix, new Cesium.Matrix4());
  }
  const entity = modelPick?.id;
  if (entity?.computeModelMatrix) {
    return entity.computeModelMatrix(viewer.clock.currentTime, new Cesium.Matrix4());
  }
  return null;
}

/** World position on the map (3D tiles, globe, or ellipsoid fallback). */
export function resolveMapPinCartesian(viewer, windowPosition, Cesium, options = {}) {
  const { excludeEntityIds = [] } = options;
  const ray = viewer.camera.getPickRay(windowPosition);
  if (!ray) return null;

  // Prime depth buffer — pickPosition often needs this for photorealistic 3D tiles.
  const picked = viewer.scene.pick(windowPosition);
  const pickedId = picked?.id?.id ?? picked?.id;
  const skipPickPosition = excludeEntityIds.includes(pickedId);

  if (!skipPickPosition) {
    const cartesian = viewer.scene.pickPosition(windowPosition);
    if (cartesian) return cartesian;
  }

  if (viewer.scene.globe?.show) {
    const cartesian = viewer.scene.globe.pick(ray, viewer.scene);
    if (cartesian) return cartesian;
  }

  // Globe is hidden when Google 3D tiles load; ellipsoid still gives lat/lng.
  return viewer.camera.pickEllipsoid(windowPosition, viewer.scene.globe.ellipsoid);
}

/** Cesium property-model click → glTF-local pin coords (same space as ModelViewer3D raycasts). */
export function cesiumModelPickToLocal(viewer, click, modelPick, Cesium) {
  if (!modelPick) return null;

  // pickPosition uses the depth buffer — call before drillPick corrupts it.
  viewer.scene.pick(click.position);
  const cartesian = viewer.scene.pickPosition(click.position);
  if (!cartesian) return null;

  const modelMatrix = getPropertyModelMatrix(modelPick, viewer, Cesium);
  if (!modelMatrix) return null;

  const inverse = Cesium.Matrix4.inverseTransformation(modelMatrix, new Cesium.Matrix4());
  const local = new Cesium.Cartesian3();
  Cesium.Matrix4.multiplyByPoint(inverse, cartesian, local);

  return {
    x: local.x,
    y: local.y,
    z: local.z ?? DEFAULT_MODEL_PIN_Z,
  };
}

/** Cesium click → model pin (model-local xyz) or neighborhood pin. */
export function resolveCesiumPinDrop(viewer, click, Cesium) {
  viewer.scene.pick(click.position);
  const topPick = viewer.scene.pick(click.position);

  if (isPropertyModelPick(topPick)) {
    const modelLocal = cesiumModelPickToLocal(viewer, click, topPick, Cesium);
    if (modelLocal) {
      return { context: 'model', ...modelLocal };
    }
    return null;
  }

  const cartesian = resolveMapPinCartesian(viewer, click.position, Cesium);
  if (!cartesian) return null;

  const carto = Cesium.Cartographic.fromCartesian(cartesian);
  return {
    context: 'map',
    lat: Cesium.Math.toDegrees(carto.latitude),
    lng: Cesium.Math.toDegrees(carto.longitude),
  };
}

export function splitPinnedComments(comments) {
  const modelPins = comments
    .filter(c => c.pin_context === 'model' && c.pin_x != null && c.pin_y != null)
    .map(c => ({ ...c, pin_z: c.pin_z ?? DEFAULT_MODEL_PIN_Z }));
  const mapPins = comments.filter(c =>
    c.pin_context === 'map' && c.pin_lat != null && c.pin_lng != null
  );
  const photoPins = comments.filter(c =>
    c.pin_context === 'photo' && c.photo_id != null
  );
  return { modelPins, mapPins, photoPins };
}

export function pinsForPhoto(comments, photoId) {
  return comments.filter(
    (c) => c.pin_context === 'photo' && c.photo_id === photoId && !c.parent_id,
  );
}

export function raycastModelLocalPin(modelRoot, camera, normalizedX, normalizedY) {
  const pointer = new THREE.Vector2(normalizedX * 2 - 1, -(normalizedY * 2 - 1));
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(modelRoot, true);
  if (hits.length === 0) return null;

  const local = modelRoot.worldToLocal(hits[0].point.clone());
  return { x: local.x, y: local.y, z: local.z ?? DEFAULT_MODEL_PIN_Z };
}

export function resolvePendingModelCoords(pending) {
  if (!pending || pending.context !== 'model') return null;
  if (pending.x == null || pending.y == null) return null;
  return { x: pending.x, y: pending.y, z: pending.z ?? DEFAULT_MODEL_PIN_Z };
}

export function isPendingPinReady(pending) {
  if (!pending) return false;
  if (pending.context === 'photo') {
    return Boolean(pending.photoId && pending.imageUrl);
  }
  if (pending.context === 'map') return pending.lat != null && pending.lng != null;
  return pending.x != null && pending.y != null;
}

export function pendingPinLabel(pending) {
  if (pending?.context === 'photo') return 'Pin on photo';
  return pending?.context === 'map' ? 'Pin placed on neighborhood map' : 'Pin placed on 3D model';
}

export function pinContextLabel(commentOrPending) {
  const ctx = commentOrPending?.pin_context || commentOrPending?.context;
  if (ctx === 'map') return 'Neighborhood';
  if (ctx === 'photo') return 'Photo';
  return 'Property';
}

export function roomFromPhoto(photo) {
  const room = photo?.room;
  if (!room || room === 'exterior') return 'outdoor';
  return room;
}

export function buildPhotoPinPending(photo, coords = null) {
  return {
    context: 'photo',
    photoId: photo.id,
    imageUrl: photo.image_url,
    title: photo.title || photo.room,
    room: roomFromPhoto(photo),
    pinPhotoX: coords?.x ?? 0.5,
    pinPhotoY: coords?.y ?? 0.5,
  };
}

export function buildWorkspacePinPayload(pendingPin) {
  if (pendingPin.context === 'photo') {
    return {
      pin_context: 'photo',
      photo_id: pendingPin.photoId,
      image_url: pendingPin.imageUrl,
      pin_photo_x: Number(pendingPin.pinPhotoX ?? 0.5),
      pin_photo_y: Number(pendingPin.pinPhotoY ?? 0.5),
    };
  }
  if (pendingPin.context === 'model') {
    return {
      pin_context: 'model',
      pin_x: Number(pendingPin.x),
      pin_y: Number(pendingPin.y),
      pin_z: Number(pendingPin.z ?? DEFAULT_MODEL_PIN_Z),
    };
  }
  return {
    pin_context: 'map',
    pin_lat: Number(pendingPin.lat),
    pin_lng: Number(pendingPin.lng),
  };
}

export function projectModelLocalPin(modelRoot, camera, width, height, { x, y, z, pin_x, pin_y, pin_z }) {
  const v = new THREE.Vector3(
    pin_x ?? x,
    pin_y ?? y,
    pin_z ?? z ?? DEFAULT_MODEL_PIN_Z,
  );
  modelRoot.localToWorld(v);
  v.project(camera);
  if (v.z > 1 || v.z < -1) return null;
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
  };
}

export function mergePinMediaFields(mediaFields = {}, styleAttachment = null) {
  if (mediaFields?.media_url) return mediaFields;
  if (!styleAttachment?.imageUrl) return mediaFields;
  return {
    ...mediaFields,
    media_url: styleAttachment.imageUrl,
    media_type: 'image',
    file_name: `${styleAttachment.styleLabel || 'style'}-${styleAttachment.room || 'room'}.jpg`,
  };
}
