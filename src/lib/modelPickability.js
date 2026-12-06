/** Parse GLB binary → glTF JSON. */
export function parseGlbJson(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) return null;
  const jsonLength = view.getUint32(12, true);
  const jsonBytes = new Uint8Array(buffer, 20, jsonLength);
  return JSON.parse(new TextDecoder().decode(jsonBytes));
}

/** glTF node names using materials with baseColor alpha < 5%. */
export function getOpacityHiddenNodeNames(gltf) {
  if (!gltf) return [];

  const transparentMaterials = new Set();
  (gltf.materials || []).forEach((mat, index) => {
    const alpha = mat.pbrMetallicRoughness?.baseColorFactor?.[3];
    if (alpha != null && alpha < 0.05) transparentMaterials.add(index);
  });

  const hidden = new Set();
  (gltf.nodes || []).forEach((node, index) => {
    if (node.mesh == null) return;
    const mesh = gltf.meshes?.[node.mesh];
    const primitives = mesh?.primitives || [];
    if (
      primitives.length > 0 &&
      primitives.every((p) => transparentMaterials.has(p.material ?? -1))
    ) {
      hidden.add(node.name || `Node_${index}`);
    }
  });

  return [...hidden];
}

/** Hide transparent glTF nodes so Cesium pickPosition hits the surface below. */
export function applyCesiumOpacityPickability(model, hiddenNodeNames) {
  if (!model?.getNode || !hiddenNodeNames?.length) return;
  for (const name of hiddenNodeNames) {
    const node = model.getNode(name);
    if (node) node.show = false;
  }
}
