import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Loader2 } from 'lucide-react';
import { vectorizeFloorPlan } from '@/lib/floorPlanVectorizer';
import {
  makeLabelSprite,
  makeFocalMarker,
  makeOrientationMarker,
  buildKitchenZone,
  buildCoverageZone,
  makeRoomPad,
} from '@/lib/floorPlanSpatial';

const ROOM_POSITIONS = {
  kitchen: { left: '12%', top: '18%', tag: 'Kitchen', color: '#6bddb5' },
  living_room: { left: '66%', top: '22%', tag: 'Living Room', color: '#fbbf24' },
  master_bedroom: { left: '60%', top: '64%', tag: 'Master Bedroom', color: '#34d399' },
  bedroom: { left: '22%', top: '60%', tag: 'Bedroom', color: '#a78bfa' },
  bathroom: { left: '40%', top: '40%', tag: 'Bathroom', color: '#60a5fa' },
  garage: { left: '78%', top: '78%', tag: 'Garage', color: '#94a3b8' },
  garden: { left: '6%', top: '78%', tag: 'Garden', color: '#4ade80' },
  home_office: { left: '46%', top: '12%', tag: 'Home Office', color: '#f472b6' },
  balcony: { left: '88%', top: '50%', tag: 'Balcony', color: '#22d3ee' },
  other: { left: '50%', top: '85%', tag: 'Other', color: '#cbd5e1' },
};

// nominal half-size for a room box when no detected region is found
function nominalBox(cx, cz, W, H) {
  const hw = Math.min(W * 0.12, 2.2);
  const hd = Math.min(H * 0.12, 2.2);
  return { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd };
}

export default function FloorPlanWalkthrough3D({ floorPlan, photos, selected, onSelect, roomOrder }) {
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [geometry, setGeometry] = useState(null);

  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  const photosRef = useRef(photos);
  selectedRef.current = selected;
  onSelectRef.current = onSelect;
  photosRef.current = photos;

  // vectorize the uploaded 2D plan into the wall geometry graph
  useEffect(() => {
    const baseImg = floorPlan?.model_url || floorPlan?.url;
    if (!baseImg) { setGeometry(null); setLoading(false); return; }
    let alive = true;
    setLoading(true);
    vectorizeFloorPlan(baseImg)
      .then((g) => { if (alive) setGeometry(g); })
      .catch(() => { if (alive) setGeometry(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [floorPlan?.model_url, floorPlan?.url]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !geometry) return undefined;

    const W = Number(geometry.plan_width_m) || 20;
    const H = Number(geometry.plan_height_m) || 12;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef0f3);
    scene.fog = new THREE.Fog(0xeef0f3, Math.max(W, H) * 2.4, Math.max(W, H) * 6);

    const camera = new THREE.PerspectiveCamera(50, el.clientWidth / el.clientHeight, 0.1, 1000);
    const dist = Math.max(W, H) * 1.6;
    camera.position.set(W * 0.5, dist * 0.95, H * 0.7 + 5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.minDistance = 3;
    controls.maxDistance = 90;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    scene.add(new THREE.AmbientLight(0xffffff, 1));
    const key = new THREE.DirectionalLight(0xffffff, 1.25);
    key.position.set(W * 0.6, 22, H * 0.6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -W; key.shadow.camera.right = W;
    key.shadow.camera.top = H; key.shadow.camera.bottom = -H;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-W * 0.5, 8, -H * 0.5);
    scene.add(fill);

    // floor slab (clean neutral base)
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.95, metalness: 0 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.1, H + 0.6), slabMat);
    slab.position.y = -0.05;
    slab.receiveShadow = true;
    scene.add(slab);

    // faint ground plan overlay (non-textured reference — kept subtle/light-grey)
    let floorTex = null;
    const planMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.55 });
    const planMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), planMat);
    planMesh.rotation.x = -Math.PI / 2;
    planMesh.position.y = 0.02;
    planMesh.receiveShadow = true;
    scene.add(planMesh);

    // solid clean CAD wall surfaces + blue edge wireframe (one mesh per vectorized segment)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfd8e6, roughness: 0.85, metalness: 0 });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x2f6db5 });
    (geometry.walls || []).forEach((w) => {
      const x1 = (Number(w.x1) - 0.5) * W;
      const z1 = (Number(w.y1) - 0.5) * H;
      const x2 = (Number(w.x2) - 0.5) * W;
      const z2 = (Number(w.y2) - 0.5) * H;
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.005) return;
      const h = Math.max(0.3, w.height_m || 3);
      const t = Math.max(0.05, w.thickness_m || 0.18);
      const geo = new THREE.BoxGeometry(len, h, t);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.position.copy(mesh.position);
      edges.rotation.copy(mesh.rotation);
      scene.add(edges);
    });

    // detected room regions → centroids + names
    const rooms = Array.isArray(geometry.rooms) ? geometry.rooms : [];
    const normToWorld = (cx, cy) => new THREE.Vector3((Number(cx) - 0.5) * W, 0, (Number(cy) - 0.5) * H);

    const photoKeys = (roomOrder && roomOrder.length ? roomOrder : Object.keys(ROOM_POSITIONS))
      .filter((k) => ROOM_POSITIONS[k] && (photosRef.current?.[k]?.length));

    // map a photo-room's nominal position onto the nearest detected region (better wall alignment)
    const nearestRoom = (nx, nz) => {
      let best = null, bd = Infinity;
      rooms.forEach((r) => {
        const p = normToWorld(r.cx, r.cy);
        const d = (p.x - nx) ** 2 + (p.z - nz) ** 2;
        if (d < bd) { bd = d; best = r; }
      });
      return best;
    };

    // photo-coverage selections, each keyed for highlight/click
    const zones = []; // { key, materials[], pad }
    const padMeshes = [];

    photoKeys.forEach((key) => {
      const meta = ROOM_POSITIONS[key];
      const nominalW = normToWorld(parseFloat(meta.left) / 100, parseFloat(meta.top) / 100);
      const det = nearestRoom(nominalW.x, nominalW.z);
      const cx = det ? normToWorld(det.cx, det.cy).x : nominalW.x;
      const cz = det ? normToWorld(det.cx, det.cy).z : nominalW.z;
      const box = nominalBox(cx, cz, W, H);

      let built;
      if (key === 'kitchen') {
        built = buildKitchenZone(box);
      } else {
        built = buildCoverageZone({ ...box, color: meta.color });
      }
      built.group.userData.key = key;
      scene.add(built.group);

      // floating label
      const label = makeLabelSprite(meta.tag);
      label.position.set(cx, 2.5, cz);
      label.scale.set(2.4, 0.72, 1);
      scene.add(label);

      // floating blue focal marker
      const fm = makeFocalMarker();
      fm.position.set(cx, 1.65, cz);
      scene.add(fm);

      const pad = makeRoomPad(box);
      pad.userData.key = key;
      scene.add(pad);
      padMeshes.push(pad);
      zones.push({ key, materials: built.materials, markerMats: fm.userData.materials });
    });

    // non-photo detected rooms → plain label + focal marker only
    rooms.forEach((r, i) => {
      if (photoKeys.length && nearestRoom) {
        // skip rooms already taken by a photo zone
        const taken = photoKeys.some((k) => {
          const m = ROOM_POSITIONS[k];
          const nw = normToWorld(parseFloat(m.left) / 100, parseFloat(m.top) / 100);
          const near = nearestRoom(nw.x, nw.z);
          return near === r;
        });
        if (taken) return;
      }
      const p = normToWorld(r.cx, r.cy);
      const name = (r.name && String(r.name).trim()) ? r.name : `Room ${i + 1}`;
      const label = makeLabelSprite(name);
      label.position.set(p.x, 2.5, p.z);
      label.scale.set(2.4, 0.72, 1);
      scene.add(label);
      const fm = makeFocalMarker();
      fm.position.set(p.x, 1.65, p.z);
      scene.add(fm);
    });

    // green orientation markers at front corners (entry/spatial anchors)
    [-1, 1].forEach((s) => {
      const om = makeOrientationMarker();
      om.position.set(s * W * 0.46, 0, -H * 0.5 - 0.4);
      scene.add(om);
    });

    // click a room pad to select that zone
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const setPointer = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    const onClick = (e) => {
      setPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(padMeshes, false);
      if (hits.length) onSelectRef.current?.(hits[0].object.userData.key);
    };
    const onMove = (e) => {
      setPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(padMeshes, false);
      renderer.domElement.style.cursor = hits.length ? 'pointer' : 'grab';
    };
    renderer.domElement.addEventListener('click', onClick);
    renderer.domElement.addEventListener('pointermove', onMove);

    // focus target follows selection
    const focusTarget = new THREE.Vector3(0, 1.2, 0);
    const applyFocus = (key) => {
      if (key && ROOM_POSITIONS[key]) {
        const nw = normToWorld(parseFloat(ROOM_POSITIONS[key].left) / 100, parseFloat(ROOM_POSITIONS[key].top) / 100);
        const det = photoKeys.includes(key) ? nearestRoom(nw.x, nw.z) : null;
        const p = det ? normToWorld(det.cx, det.cy) : nw;
        focusTarget.set(p.x, 1.2, p.z);
      } else {
        focusTarget.set(0, 1.2, 0);
      }
    };
    applyFocus(selectedRef.current);
    let lastSel = null;
    let frameId;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (selectedRef.current !== lastSel) { lastSel = selectedRef.current; applyFocus(lastSel); }
      controls.target.lerp(focusTarget, 0.08);
      controls.update();

      // highlight selected zone, dim others; markers always subtle
      const sel = selectedRef.current;
      zones.forEach((z) => {
        const isSel = sel === z.key;
        const dim = sel && !isSel;
        z.materials.forEach((m) => {
          let wantE, wantI;
          if (isSel) { wantE = 0x2f6db5; wantI = 0.5; }
          else if (dim) { wantE = 0x000000; wantI = 0; }
          else { wantE = 0x000000; wantI = 0; }
          const ce = m.emissive.getHex();
          if (ce !== wantE) m.emissive.setHex(wantE);
          if (Math.abs((m.emissiveIntensity || 0) - wantI) > 0.02) m.emissiveIntensity = wantI;
        });
        const markT = isSel ? 1.3 : dim ? 0.45 : 0.85;
        z.markerMats.forEach((m) => {
          if (Math.abs(m.emissiveIntensity - markT) > 0.03) m.emissiveIntensity = markT;
        });
      });

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(el);

    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('pointermove', onMove);
      controls.dispose();
      renderer.dispose();
      if (floorTex) floorTex.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [geometry, floorPlan?.model_url, floorPlan?.url, roomOrder]);

  return (
    <div ref={containerRef} className="relative w-full h-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 z-10">
          <div className="flex items-center gap-2 text-pink-600">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs font-semibold">Generating spatial blueprint…</span>
          </div>
        </div>
      )}
      {!loading && !geometry && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400">
          Spatial map could not be built from this floor plan.
        </div>
      )}
    </div>
  );
}

export { ROOM_POSITIONS };