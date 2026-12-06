import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Loader2 } from 'lucide-react';

/**
 * Renders the generated 3D floor plan render as an interactable 3D scene —
 * orbit (drag), zoom (scroll), and pan — like inspecting a GLB model.
 */
export default function InteractableFloorPlan3D({ imageUrl, className = '' }) {
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3f4f6);

    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / el.clientHeight, 0.1, 1000);
    camera.position.set(0, 9, 13);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 4;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    scene.add(new THREE.AmbientLight(0xffffff, 1));
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(8, 14, 8);
    scene.add(dir);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(-8, 6, -6);
    scene.add(fill);

    const W = 16;
    const D = W * 0.66;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    scene.add(plane);

    // walls — real extruded 3D boxes, default 3m tall. Floor plan render stays 2D underneath.
    const WALL_H = 3; // meters (default wall height)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xcfd8e6, roughness: 0.8, metalness: 0 });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x2f6db5 });
    const wt = 0.25; // wall thickness
    const halfW = W / 2;
    const halfD = D / 2;
    const wallDefs = [
      { w: W + wt, d: wt, x: 0, z: -halfD },   // north
      { w: W + wt, d: wt, x: 0, z: halfD },    // south
      { w: wt, d: D + wt, x: -halfW, z: 0 },    // west
      { w: wt, d: D + wt, x: halfW, z: 0 },     // east
    ];
    wallDefs.forEach((def) => {
      const geo = new THREE.BoxGeometry(def.w, WALL_H, def.d);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(def.x, WALL_H / 2, def.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      // blue outline edges → makes the 3D box (x/y/z) clearly visible
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.position.copy(mesh.position);
      scene.add(edges);
    });

    // subtle ground grid for x/z spatial reference
    const grid = new THREE.GridHelper(W, 16, 0x9fb3c8, 0xd6deea);
    grid.position.y = 0.01;
    grid.material.transparent = true;
    grid.material.opacity = 0.4;
    scene.add(grid);

    let tex = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    if (imageUrl) {
      loader.load(
        imageUrl,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = renderer.capabilities.getMaxAnisotropy();
          mat.map = t;
          mat.needsUpdate = true;
          tex = t;
          setLoading(false);
        },
        undefined,
        () => { setError(true); setLoading(false); }
      );
    } else {
      setLoading(false);
    }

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
      if (tex) tex.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [imageUrl]);

  return (
    <div ref={containerRef} className={`relative w-full h-full ${className}`}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 z-10">
          <div className="flex items-center gap-2 text-pink-600">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs font-semibold">Loading 3D model…</span>
          </div>
        </div>
      )}
      {error && (
        <div className="absolute bottom-2 left-2 text-xs text-red-500 bg-white/70 px-2 py-1 rounded z-10">
          Could not load 3D model
        </div>
      )}
    </div>
  );
}