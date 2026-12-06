import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Loader2, Compass } from 'lucide-react';

/**
 * Per-room 360° panorama viewer. Composites the room's photos across the inside
 * of a cylinder so the viewer can look around the full 360° from inside the room.
 * Drag to look, scroll to zoom (FOV). One WebGL context per mounted instance.
 */
export default function RoomPanorama360({ photos }) {
  const ref = useRef(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const urls = (photos || []).map((p) => p.url).filter(Boolean);
    if (!urls.length) { setLoading(false); return undefined; }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);

    const camera = new THREE.PerspectiveCamera(75, el.clientWidth / el.clientHeight, 0.1, 1000);
    camera.rotation.order = 'YXZ';

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 1));

    // room shell — dark cylinder + flat floor/ceiling caps. Source photos are placed
    // as FLAT billboards around the viewer, so each keeps its exact original
    // perspective and position (no cylindrical stretch / no symmetric wrap).
    const R = 10;
    const shellH = R * 0.8;
    const cylGeo = new THREE.CylinderGeometry(R, R, shellH, 96, 1, true);
    const cylMat = new THREE.MeshBasicMaterial({ color: 0x0b1220, side: THREE.BackSide });
    const cyl = new THREE.Mesh(cylGeo, cylMat);
    scene.add(cyl);
    const capMat = new THREE.MeshBasicMaterial({ color: 0x101a30, side: THREE.BackSide });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 96), capMat);
    floor.rotation.x = Math.PI / 2; floor.position.y = -shellH / 2;
    scene.add(floor);
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 96), capMat);
    ceil.rotation.x = -Math.PI / 2; ceil.position.y = shellH / 2;
    scene.add(ceil);

    const billboards = [];
    let alive = true;
    Promise.all(
      urls.map(
        (u) =>
          new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = u;
          }),
      ),
    )
      .then((imgs) => {
        if (!alive) return;
        const valid = imgs.filter(Boolean);
        if (!valid.length) { setErr(true); setLoading(false); return; }
        // vertical FOV each photo subtends — keeps natural perspective on a flat plane
        const beta = THREE.MathUtils.degToRad(50);
        const h = 2 * R * Math.tan(beta / 2);
        const specs = valid.map((im) => {
          const aspect = (im.width / im.height) || 1.5;
          const w = h * aspect;
          const alpha = 2 * Math.atan2(w / 2, R);
          return { im, w, h, alpha };
        });
        // center the strip at yaw 0 so the first photo sits straight ahead
        const total = specs.reduce((s, sp) => s + sp.alpha, 0);
        let acc = -total / 2;
        specs.forEach((sp) => {
          const theta = acc + sp.alpha / 2;
          acc += sp.alpha;
          const geo = new THREE.PlaneGeometry(sp.w, sp.h);
          const tex = new THREE.Texture(sp.im);
          tex.needsUpdate = true;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
          const plane = new THREE.Mesh(geo, mat);
          plane.position.set(R * Math.sin(theta), 0, -R * Math.cos(theta));
          plane.rotation.y = -theta; // face the center, preserving the photo's original orientation
          scene.add(plane);
          billboards.push({ geo, mat, tex });
        });
        setLoading(false);
      })
      .catch(() => { if (alive) { setErr(true); setLoading(false); } });

    // look-around controls (drag to rotate view, wheel to zoom)
    let yaw = 0, pitch = 0, dragging = false, lx = 0, ly = 0;
    const onDown = (e) => { dragging = true; lx = e.clientX; ly = e.clientY; };
    const onUp = () => { dragging = false; };
    const onMove = (e) => {
      if (!dragging) return;
      yaw -= (e.clientX - lx) * 0.005;
      pitch -= (e.clientY - ly) * 0.005;
      pitch = Math.max(-1.2, Math.min(1.2, pitch));
      lx = e.clientX; ly = e.clientY;
    };
    const onWheel = (e) => {
      e.preventDefault();
      camera.fov = Math.max(35, Math.min(95, camera.fov + Math.sign(e.deltaY) * 3));
      camera.updateProjectionMatrix();
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    let frame;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('wheel', onWheel);
      billboards.forEach((b) => { b.geo.dispose(); b.mat.dispose(); b.tex.dispose(); });
      cylGeo.dispose(); cylMat.dispose(); capMat.dispose();
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [photos]);

  return (
    <div className="relative w-full h-full">
      <div ref={ref} className="absolute inset-0" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 z-10">
          <div className="flex items-center gap-2 text-pink-600">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs font-semibold">Building 360° panorama…</span>
          </div>
        </div>
      )}
      {err && (
        <div className="absolute bottom-2 left-2 text-xs text-red-500 bg-white/70 px-2 py-1 rounded z-10">
          Could not load panorama
        </div>
      )}
      <div className="absolute top-2 left-2 px-2 py-1 rounded bg-black/60 text-white text-[10px] font-semibold flex items-center gap-1 z-10 pointer-events-none">
        <Compass className="w-3 h-3" /> 360° · drag to look · scroll to zoom
      </div>
    </div>
  );
}