import * as THREE from 'three';

/**
 * Builders for the "blank canvas" spatial-map stage of the floor plan walkthrough.
 * Pure geometry + flat materials — no photo textures. Counters / appliances /
 * coverage slabs are simplified orthogonal volumes that visually mark zones
 * ready for future texture stitching.
 */

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function makeLabelSprite(text) {
  const w = 320, h = 96;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  roundRect(ctx, 8, 8, w - 16, h - 16, 16); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(47,109,181,0.85)';
  roundRect(ctx, 8, 8, w - 16, h - 16, 16); ctx.stroke();
  ctx.fillStyle = 'rgba(31,45,71,0.96)';
  ctx.font = '700 36px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText((text || '').toUpperCase(), w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
}

/** floating blue focal-point marker — octahedron + halo ring */
export function makeFocalMarker(color = 0x2f6db5) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.95 })
  );
  g.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.02, 8, 32),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, transparent: true, opacity: 0.55 })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  g.userData.materials = [core.material, ring.material];
  return g;
}

/** green orientation marker — up arrow + base ring */
export function makeOrientationMarker(color = 0x34d399) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.5, 16),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.4 })
  );
  cone.position.y = 0.25;
  g.add(cone);
  const base = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.03, 8, 24),
    new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.75, emissive: color, emissiveIntensity: 0.2 })
  );
  base.rotation.x = Math.PI / 2;
  g.add(base);
  return g;
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** kitchen zone: L-shaped counter run + island + simplified appliance blocks */
export function buildKitchenZone({ minX, maxX, minZ, maxZ }) {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.7, metalness: 0 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.32, metalness: 0.05 });
  const applMat = new THREE.MeshStandardMaterial({ color: 0x9aa5b1, roughness: 0.3, metalness: 0.6 });
  const cookMat = new THREE.MeshStandardMaterial({ color: 0x1f2933, roughness: 0.4, metalness: 0.2 });

  const CH = 0.92;          // counter height
  const D = 0.62;           // counter depth
  const backW = maxX - minX;
  const rightD = maxZ - minZ;

  // back run (against maxZ wall)
  g.add(box(backW, CH, D, cabMat, (minX + maxX) / 2, CH / 2, maxZ - D / 2));
  g.add(box(backW + 0.04, 0.06, D + 0.04, topMat, (minX + maxX) / 2, CH + 0.03, maxZ - D / 2));

  // right run (against maxX wall) — forms the L
  g.add(box(D, CH, rightD, cabMat, maxX - D / 2, CH / 2, (minZ + maxZ) / 2));
  g.add(box(D + 0.04, 0.06, rightD + 0.04, topMat, maxX - D / 2, CH + 0.03, (minZ + maxZ) / 2));

  // refrigerator (tall grey block, left end of back run)
  g.add(box(0.72, 1.8, 0.72, applMat, minX + 0.4, 0.9, maxZ - D / 2));

  // range (grey block + dark cooktop, right end of back run)
  const rangeX = maxX - 0.55;
  g.add(box(0.62, 0.86, 0.6, applMat, rangeX, 0.43, maxZ - D / 2));
  g.add(box(0.6, 0.04, 0.58, cookMat, rangeX, 0.88, maxZ - D / 2));

  // island peninsula (in room interior)
  const ix = (minX + maxX) / 2 - backW * 0.08;
  const iz = (minZ + maxZ) / 2 + 0.25;
  g.add(box(1.5, 0.86, 0.7, cabMat, ix, 0.43, iz));
  g.add(box(1.54, 0.06, 0.74, topMat, ix, 0.89, iz));

  g.userData.materials = [cabMat, topMat, applMat, cookMat];
  return { group: g, materials: g.userData.materials };
}

/** plain photo-coverage "stitch target" zone — tinted slab + small post marker */
export function buildCoverageZone({ minX, maxX, minZ, maxZ, color = 0xfbbf24 }) {
  const g = new THREE.Group();
  const w = maxX - minX, d = maxZ - minZ;
  const slabMat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.18, roughness: 0.8, emissive: color, emissiveIntensity: 0.1 });
  g.add(box(w, 0.04, d, slabMat, (minX + maxX) / 2, 0.06, (minZ + maxZ) / 2));
  const postMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.5 });
  g.add(box(0.12, 1.6, 0.12, postMat, minX + 0.25, 0.8, minZ + 0.25));
  g.userData.materials = [slabMat, postMat];
  return { group: g, materials: g.userData.materials };
}

/** invisible clickable pad covering a room box, for room selection */
export function makeRoomPad({ minX, maxX, minZ, maxZ }) {
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.2, maxX - minX), 3, Math.max(0.2, maxZ - minZ)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  pad.position.set((minX + maxX) / 2, 1.5, (minZ + maxZ) / 2);
  return pad;
}