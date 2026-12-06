import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { Loader2, FileCode2 } from 'lucide-react';
import { clearModelPinOverlay, syncModelPinOverlay } from '@/lib/modelPinOverlay';
import { raycastModelLocalPin } from '@/lib/workspacePins';

export default function ModelViewer3D({
  modelUrl,
  modelType,
  zipBlobUrls = null,
  className = '',
  pins = [],
  activePinId = null,
  onPinClick,
  pinMode = false,
  onPinDropped,
  pendingPin = null,
}) {
  const containerRef = useRef(null);
  const pinOverlayRef = useRef(null);
  const rendererRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cameraRef = useRef(null);
  const modelRootRef = useRef(null);
  const pinsRef = useRef(pins);
  const activePinIdRef = useRef(activePinId);
  const onPinClickRef = useRef(onPinClick);
  const pinModeRef = useRef(pinMode);
  const onPinDroppedRef = useRef(onPinDropped);
  const pendingPinRef = useRef(pendingPin);
  const pinElsRef = useRef(new Map());

  pinsRef.current = pins;
  activePinIdRef.current = activePinId;
  onPinClickRef.current = onPinClick;
  pinModeRef.current = pinMode;
  onPinDroppedRef.current = onPinDropped;
  pendingPinRef.current = pendingPin;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d1f);
    scene.fog = new THREE.Fog(0x060d1f, 20, 80);

    // Grid
    const grid = new THREE.GridHelper(40, 40, 0x1d3461, 0x0f1e3a);
    scene.add(grid);

    // Lights
    const ambient = new THREE.AmbientLight(0x4a90d9, 0.8);
    scene.add(ambient);
    const dir1 = new THREE.DirectionalLight(0xffffff, 2);
    dir1.position.set(10, 20, 10);
    dir1.castShadow = true;
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x3b82f6, 0.5);
    dir2.position.set(-10, 5, -10);
    scene.add(dir2);
    const pointLight = new THREE.PointLight(0x3b82f6, 1, 30);
    pointLight.position.set(0, 8, 0);
    scene.add(pointLight);

    // Camera
    const camera = new THREE.PerspectiveCamera(60, el.clientWidth / el.clientHeight, 0.1, 1000);
    camera.position.set(8, 6, 8);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false;
    controls.minDistance = 2;
    controls.maxDistance = 50;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;
    controls.addEventListener('start', () => { controls.autoRotate = false; });
    
    // Load model or show demo building
    const setModelRoot = (obj) => {
      modelRootRef.current = obj;
    };

    const loadModel = () => {
      if (!modelUrl) {
        setModelRoot(addDemoBuilding(scene));
        return;
      }

      const ext = modelType || modelUrl.split('.').pop().toLowerCase().split('?')[0];

      // CAD formats not renderable in browser — show info and demo
      if (['dwg', 'dxf', 'rvt'].includes(ext)) {
        setModelRoot(addDemoBuilding(scene));
        return;
      }

      setLoading(true);

      // Build a LoadingManager that resolves texture filenames from the zip blob map
      const manager = new THREE.LoadingManager();
      if (zipBlobUrls) {
        manager.setURLModifier((url) => {
          const filename = url.split('/').pop().split('?')[0];
          if (zipBlobUrls[filename]) return zipBlobUrls[filename];
          if (zipBlobUrls[url]) return zipBlobUrls[url];
          return url;
        });
      }

      const onLoad = (obj) => {
        const box = new THREE.Box3().setFromObject(obj);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = maxDim > 0 ? 6 / maxDim : 1;
        obj.scale.setScalar(scale);
        obj.position.set(-center.x * scale, -center.y * scale + (size.y * scale) / 2, -center.z * scale);
        scene.add(obj);
        setModelRoot(obj);
        setLoading(false);
      };

      const onError = (err) => {
        console.error('Could not load model:', err);
        setError('Could not load model');
        setLoading(false);
        setModelRoot(addDemoBuilding(scene));
      };

      if (ext === 'glb' || ext === 'gltf') {
        new GLTFLoader(manager).load(modelUrl, (gltf) => onLoad(gltf.scene), undefined, onError);
      } else if (ext === 'obj') {
        new OBJLoader(manager).load(modelUrl, (obj) => {
          // OBJ uses Z-up convention — rotate to Y-up so it stands upright
          obj.rotation.x = -Math.PI / 2;
          obj.traverse(child => {
            if (child.isMesh) {
              // Preserve vertex colors if present, otherwise use a neutral material
              const hasVertexColors = child.geometry?.attributes?.color != null;
              if (!child.material || child.material.type === 'MeshBasicMaterial') {
                child.material = new THREE.MeshStandardMaterial({
                  vertexColors: hasVertexColors,
                  color: hasVertexColors ? 0xffffff : 0xd4a574,
                  roughness: 0.6,
                  metalness: 0.1,
                });
              } else {
                child.material.roughness = 0.6;
                child.material.metalness = 0.1;
                child.material.needsUpdate = true;
              }
            }
          });
          onLoad(obj);
        }, undefined, onError);
      } else if (ext === 'fbx') {
        try {
          new FBXLoader(manager).load(
            modelUrl,
            (fbx) => {
              try {
                fbx.traverse(child => {
                  if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                  }
                });
                onLoad(fbx);
              } catch (err) {
                onError(err);
              }
            },
            undefined,
            onError
          );
        } catch (err) {
          onError(err);
        }
      } else {
        setModelRoot(addDemoBuilding(scene));
      }
    };

    try {
      loadModel();
    } catch (err) {
      console.error('Could not load model:', err);
      setError('Could not load model');
      setLoading(false);
      setModelRoot(addDemoBuilding(scene));
    }

    const handleCanvasClick = (event) => {
      if (!pinModeRef.current || !onPinDroppedRef.current) return;
      const modelRoot = modelRootRef.current;
      const cam = cameraRef.current;
      if (!modelRoot || !cam) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const normalizedX = (event.clientX - rect.left) / rect.width;
      const normalizedY = (event.clientY - rect.top) / rect.height;
      const hit = raycastModelLocalPin(modelRoot, cam, normalizedX, normalizedY);
      if (!hit) return;

      onPinDroppedRef.current({ ...hit, context: 'model' });
    };

    renderer.domElement.addEventListener('click', handleCanvasClick);

    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
      pointLight.position.x = Math.sin(Date.now() * 0.001) * 8;
      pointLight.position.z = Math.cos(Date.now() * 0.001) * 8;
      renderer.render(scene, camera);
      updatePinOverlay();
    };

    const updatePinOverlay = () => {
      syncModelPinOverlay(pinOverlayRef.current, {
        pins: pinsRef.current,
        pendingPin: pendingPinRef.current,
        activePinId: activePinIdRef.current,
        modelRoot: modelRootRef.current,
        camera: cameraRef.current,
        width: el.clientWidth,
        height: el.clientHeight,
        onPinClick: (id) => onPinClickRef.current?.(id),
        pinEls: pinElsRef.current,
      });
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
      renderer.domElement.removeEventListener('click', handleCanvasClick);
      controls.dispose();
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
      clearModelPinOverlay(pinOverlayRef.current, pinElsRef.current);
      cameraRef.current = null;
      modelRootRef.current = null;
    };
  }, [modelUrl, modelType, zipBlobUrls]);

  useEffect(() => {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    canvas.style.cursor = pinMode ? 'crosshair' : '';
  }, [pinMode]);

  const isCadFile = modelType && ['dwg', 'dxf', 'rvt'].includes(modelType);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div ref={pinOverlayRef} className="absolute inset-0 z-10 pointer-events-none overflow-hidden" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-card/80 z-20">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Loading 3D model...</p>
          </div>
        </div>
      )}
      {isCadFile && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-card/90 backdrop-blur border border-border/60 rounded-xl px-4 py-2 flex items-center gap-2 text-xs text-muted-foreground">
          <FileCode2 className="w-4 h-4 text-primary shrink-0" />
          CAD file (.{modelType}) stored — demo view shown
        </div>
      )}
      {error && (
        <div className="absolute bottom-4 left-4 z-20 bg-destructive/20 border border-destructive/30 text-destructive text-xs px-3 py-2 rounded-lg">
          {error} — showing demo view
        </div>
      )}
    </div>
  );
}

function addDemoBuilding(scene) {
  const group = new THREE.Group();

  const podGeo = new THREE.BoxGeometry(3, 0.5, 3);
  const podMat = new THREE.MeshStandardMaterial({ color: 0x0f2854, roughness: 0.2, metalness: 0.8 });
  const pod = new THREE.Mesh(podGeo, podMat);
  pod.position.y = 0.25;
  group.add(pod);

  const towerGeo = new THREE.BoxGeometry(1.8, 5, 1.8);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.1, metalness: 0.9, emissive: 0x0d2377, emissiveIntensity: 0.2 });
  const tower = new THREE.Mesh(towerGeo, towerMat);
  tower.position.y = 3;
  group.add(tower);

  const spireGeo = new THREE.ConeGeometry(0.3, 1.5, 8);
  const spireMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.05, metalness: 1, emissive: 0x3b82f6, emissiveIntensity: 0.5 });
  const spire = new THREE.Mesh(spireGeo, spireMat);
  spire.position.y = 6.25;
  group.add(spire);

  const wireGeo = new THREE.BoxGeometry(1.82, 5.02, 1.82);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, wireframe: true, transparent: true, opacity: 0.15 });
  const wire = new THREE.Mesh(wireGeo, wireMat);
  wire.position.y = 3;
  group.add(wire);

  scene.add(group);
  return group;
}
