import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Loader2 } from 'lucide-react';

/**
 * CAD-style extrusion: renders EVERY wall segment exactly as vectorized from
 * the floor plan — one independent mesh per segment, constant thickness,
 * no merging, no snapping, no room-based geometry. Rooms are labels only.
 *
 * Coordinate convention (normalized 0..1): x=0 left, y=0 top — identical to the
 * displayed floor-plan image, so the 2D overlay and 3D walls are pixel-aligned.
 */
function makeLabelTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(47,109,181,0.85)';
  ctx.font = '600 30px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text || '', 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export default function FloorPlanModel3D({ imageUrl, geometry, className = '' }) {
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const W = Number(geometry?.plan_width_m) || 12;
    const H = Number(geometry?.plan_height_m) || 9;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef0f3);

    const camera = new THREE.PerspectiveCamera(50, el.clientWidth / el.clientHeight, 0.1, 1000);
    const dist = Math.max(W, H) * 1.5;
    camera.position.set(W * 0.55, dist, H * 0.6 + 4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.2, 0);
    controls.minDistance = 3;
    controls.maxDistance = 80;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    scene.add(new THREE.AmbientLight(0xffffff, 1));
    const dir = new THREE.DirectionalLight(0xffffff, 1.3);
    dir.position.set(W * 0.6, 20, H * 0.6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -W; dir.shadow.camera.right = W;
    dir.shadow.camera.top = H; dir.shadow.camera.bottom = -H;
    scene.add(dir);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-W * 0.5, 8, -H * 0.5);
    scene.add(fill);

    // floor slab
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.95, metalness: 0 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.1, H + 0.6), slabMat);
    slab.position.y = -0.05;
    slab.receiveShadow = true;
    scene.add(slab);

    // ground reference: the uploaded 2D plan, aligned exactly (left=left, top=top)
    let floorTex = null;
    const planMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, transparent: true, opacity: 0.92 });
    const planMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), planMat);
    planMesh.rotation.x = -Math.PI / 2;
    planMesh.position.y = 0.02;
    planMesh.receiveShadow = true;
    scene.add(planMesh);
    if (imageUrl) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        imageUrl,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = renderer.capabilities.getMaxAnisotropy();
          planMat.map = t;
          planMat.needsUpdate = true;
          floorTex = t;
          setLoading(false);
        },
        undefined,
        () => setLoading(false)
      );
    } else {
      setLoading(false);
    }

    // extrude every wall segment exactly as vectorized — one mesh per segment
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfd8e6, roughness: 0.8, metalness: 0 });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x2f6db5 });
    const walls = Array.isArray(geometry?.walls) ? geometry.walls : [];

    const extrude = (x1, z1, x2, z2, hgt, th) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.005) return; // skip only truly degenerate dots
      const h = Math.max(0.3, hgt || 3);
      const t = Math.max(0.05, th || 0.18);
      const geo = new THREE.BoxGeometry(len, h, t);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.position.copy(mesh.position);
      edges.rotation.copy(mesh.rotation);
      scene.add(edges);
    };

    if (walls.length) {
      walls.forEach((w) => {
        extrude(
          (Number(w.x1) - 0.5) * W,
          (Number(w.y1) - 0.5) * H,
          (Number(w.x2) - 0.5) * W,
          (Number(w.y2) - 0.5) * H,
          w.height_m, w.thickness_m
        );
      });
    } else {
      const hw = W / 2, hd = H / 2;
      extrude(-hw, -hd, hw, -hd, 3, 0.18);
      extrude(-hw, hd, hw, hd, 3, 0.18);
      extrude(-hw, -hd, -hw, hd, 3, 0.18);
      extrude(hw, -hd, hw, hd, 3, 0.18);
    }

    // room labels — informational only, never affect wall placement
    const rooms = Array.isArray(geometry?.rooms) ? geometry.rooms : [];
    rooms.forEach((r) => {
      if (!r || !r.name) return;
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabelTexture(r.name), transparent: true }));
      spr.position.set((Number(r.cx) - 0.5) * W, 0.35, (Number(r.cy) - 0.5) * H);
      spr.scale.set(2.2, 1.1, 1);
      scene.add(spr);
    });

    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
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
      controls.dispose();
      renderer.dispose();
      if (floorTex) floorTex.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [imageUrl, geometry]);

  return (
    <div ref={containerRef} className={`relative w-full h-full ${className}`}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 z-10">
          <div className="flex items-center gap-2 text-pink-600">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs font-semibold">Building 3D model…</span>
          </div>
        </div>
      )}
    </div>
  );
}