import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import {
  Box,
  Grid3x3,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  applyRenderMode,
  attachWireframeLines,
  createWireframeLineMaterial,
} from "../utils/wireframeGeometry";

export interface ModelStats {
  vertices: number;
  faces: number;
}

interface ModelViewerProps {
  modelUrl: string;
  modelName?: string;
  compact?: boolean;
  initialAutoRotate?: boolean;
  onModelStats?: (stats: ModelStats) => void;
}

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "alphaMap",
  "bumpMap",
  "displacementMap",
  "envMap",
  "lightMap",
] as const;

function disposeMaterial(mat: THREE.Material) {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = record[key];
    if (tex instanceof THREE.Texture) {
      tex.dispose();
    }
  }
  mat.dispose();
}

function disposeObject3D(
  root: THREE.Object3D | null,
  wireframeLines: THREE.LineSegments[]
) {
  for (const line of wireframeLines) {
    line.geometry.dispose();
  }
  wireframeLines.length = 0;

  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(disposeMaterial);
        } else {
          disposeMaterial(mesh.material);
        }
      }
    }
  });
}

function extractModelStats(root: THREE.Object3D): ModelStats {
  let vertices = 0;
  let faces = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute("position");
    const vertCount = pos ? pos.count : 0;
    vertices += vertCount;
    if (mesh.geometry.index) {
      faces += Math.floor(mesh.geometry.index.count / 3);
    } else {
      faces += Math.floor(vertCount / 3);
    }
  });
  return { vertices, faces };
}

function detectIsPly(modelUrl: string, modelName?: string, buffer?: ArrayBuffer): boolean {
  if (/\.ply(\?|#|$)/i.test(modelUrl) || (modelName && /\.ply$/i.test(modelName))) {
    return true;
  }
  if (buffer && buffer.byteLength >= 4) {
    const header = new TextDecoder().decode(new Uint8Array(buffer, 0, Math.min(16, buffer.byteLength)));
    if (header.startsWith("ply")) return true;
  }
  return false;
}

export function ModelViewer({
  modelUrl,
  modelName,
  compact = false,
  initialAutoRotate = true,
  onModelStats,
}: ModelViewerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const floorRef = useRef<THREE.Mesh | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const wireframeLinesRef = useRef<THREE.LineSegments[]>([]);
  const wireframeMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const defaultCameraPosRef = useRef(new THREE.Vector3(1.6, 1.0, 2.3));
  const defaultTargetRef = useRef(new THREE.Vector3(0, 0, 0));
  const zoomBoundsRef = useRef({ min: 0.4, max: 10 });
  const wireframeRef = useRef(false);
  const onModelStatsRef = useRef(onModelStats);
  onModelStatsRef.current = onModelStats;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(() => {
    if (typeof window === "undefined") return initialAutoRotate;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return initialAutoRotate;
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  wireframeRef.current = wireframe;
  const autoRotatePrefRef = useRef(autoRotate);
  autoRotatePrefRef.current = autoRotate;

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.copy(defaultCameraPosRef.current);
    controlsRef.current.target.copy(defaultTargetRef.current);
    controlsRef.current.update();
  };

  const zoomCamera = (factor: number) => {
    if (!cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;
    const target = controlsRef.current.target;
    const offset = camera.position.clone().sub(target);
    const { min, max } = zoomBoundsRef.current;
    const nextLength = THREE.MathUtils.clamp(offset.length() * factor, min, max);
    offset.setLength(nextLength);
    camera.position.copy(target).add(offset);
    controlsRef.current.update();
  };

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen is blocked by browser policy
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setLoading(true);
    setError(null);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0E0B08");

    const width = container.clientWidth || (compact ? 480 : 720);
    const height = container.clientHeight || (compact ? 320 : 520);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.01, 120);
    camera.position.set(1.6, 1.0, 2.3);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = !compact;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controls.minDistance = 0.4;
    controls.maxDistance = 10;
    controls.autoRotate = autoRotatePrefRef.current;
    controls.autoRotateSpeed = 1.35;
    controlsRef.current = controls;

    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    const onControlStart = () => {
      if (resumeTimer) {
        clearTimeout(resumeTimer);
        resumeTimer = null;
      }
      controls.autoRotate = false;
    };
    const onControlEnd = () => {
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        controls.autoRotate = autoRotatePrefRef.current;
      }, 1400);
    };
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);

    const ambient = new THREE.AmbientLight(0xfaf2e8, 0.88);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xfff5e4, 0x261d14, 0.68);
    scene.add(hemi);

    const keySpot = new THREE.SpotLight(0xfff1dc, 28, 22, Math.PI / 3.6, 0.55, 1.3);
    keySpot.position.set(3.0, 4.6, 3.8);
    keySpot.castShadow = true;
    keySpot.shadow.mapSize.width = 1024;
    keySpot.shadow.mapSize.height = 1024;
    keySpot.shadow.bias = -0.0005;
    scene.add(keySpot);

    const fillLeft = new THREE.DirectionalLight(0xe8d5bc, 0.78);
    fillLeft.position.set(-4.0, 2.0, -1.2);
    scene.add(fillLeft);

    const fillRight = new THREE.DirectionalLight(0xf5ebdd, 0.55);
    fillRight.position.set(4.0, 1.6, 0.8);
    scene.add(fillRight);

    const rimBack = new THREE.DirectionalLight(0xf4d9a0, 0.85);
    rimBack.position.set(0.0, 2.6, -4.4);
    scene.add(rimBack);

    const floorGeo = new THREE.CircleGeometry(4.5, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x16120e,
      roughness: 0.9,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.82;
    floor.receiveShadow = true;
    scene.add(floor);
    floorRef.current = floor;

    const grid = new THREE.GridHelper(4.8, 18, 0x584632, 0x261f18);
    grid.position.y = -0.815;
    grid.visible = showGrid;
    scene.add(grid);
    gridRef.current = grid;

    // Warm champagne-gold overlay keeping the original model colours and depth crisp beneath real mesh edges
    const lineMat = createWireframeLineMaterial();
    wireframeMatRef.current = lineMat;

    const gltfLoader = new GLTFLoader();
    const plyLoader = new PLYLoader();
    const abortController = new AbortController();
    let disposed = false;

    const finalizeLoadedRoot = (root: THREE.Group) => {
      if (disposed) {
        disposeObject3D(root, wireframeLinesRef.current);
        return;
      }

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = (compact ? 1.85 : 1.7) / maxDim;
      root.scale.setScalar(scale);
      root.position.sub(center.multiplyScalar(scale));

      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      onModelStatsRef.current?.(extractModelStats(root));
      attachWireframeLines(root, lineMat, wireframeLinesRef.current);

      const scaledBox = new THREE.Box3().setFromObject(root);
      const scaledCenter = new THREE.Vector3();
      const sphere = new THREE.Sphere();
      scaledBox.getCenter(scaledCenter);
      scaledBox.getBoundingSphere(sphere);

      if (floorRef.current) {
        floorRef.current.position.y = scaledBox.min.y - 0.02;
      }
      if (gridRef.current) {
        gridRef.current.position.y = scaledBox.min.y - 0.015;
      }

      const radius = Math.max(sphere.radius, 0.25);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const fitDistance = THREE.MathUtils.clamp(
        (radius / Math.sin(fovRad / 2)) * (compact ? 1.15 : 1.24),
        1.1,
        6.5
      );
      const camDir = new THREE.Vector3(0.45, 0.3, 0.88).normalize();
      const fittedPos = scaledCenter.clone().addScaledVector(camDir, fitDistance);

      defaultCameraPosRef.current.copy(fittedPos);
      defaultTargetRef.current.copy(scaledCenter);
      zoomBoundsRef.current = {
        min: Math.max(0.25, radius * 0.45),
        max: Math.max(6, radius * 6),
      };

      camera.near = Math.max(0.01, radius * 0.02);
      camera.far = Math.max(100, radius * 25);
      camera.updateProjectionMatrix();

      controls.minDistance = zoomBoundsRef.current.min;
      controls.maxDistance = zoomBoundsRef.current.max;
      camera.position.copy(fittedPos);
      controls.target.copy(scaledCenter);
      controls.update();

      applyRenderMode(root, wireframeRef.current);
      scene.add(root);
      modelGroupRef.current = root;
      setLoading(false);
    };

    const loadAuthenticatedModel = async () => {
      try {
        const res = await fetch(modelUrl, {
          credentials: "include",
          signal: abortController.signal,
        });
        if (!res.ok) {
          throw new Error(
            res.status === 401
              ? "Please sign in again to view this 3D model."
              : `Could not load 3D model (status ${res.status}).`
          );
        }
        const buffer = await res.arrayBuffer();
        if (disposed) return;

        if (detectIsPly(modelUrl, modelName, buffer)) {
          const geom = plyLoader.parse(buffer);
          geom.computeVertexNormals();
          const hasColor = Boolean(geom.getAttribute("color"));
          const mat = new THREE.MeshStandardMaterial({
            color: hasColor ? 0xffffff : 0xd9c2a3,
            vertexColors: hasColor,
            roughness: 0.62,
            metalness: 0.12,
            side: THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(geom, mat);
          const group = new THREE.Group();
          group.add(mesh);
          finalizeLoadedRoot(group);
          return;
        }

        gltfLoader.parse(
          buffer,
          "",
          (gltf) => {
            finalizeLoadedRoot(gltf.scene);
          },
          (parseErr) => {
            if (disposed) return;
            console.error("GLB parse error:", parseErr);
            setError("Unable to open this 3D model file.");
            setLoading(false);
          }
        );
      } catch (err) {
        if (disposed || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        console.error("Model load error:", err);
        setError(
          err instanceof Error ? err.message : "Failed to load the 3D model."
        );
        setLoading(false);
      }
    };

    void loadAuthenticatedModel();

    let animId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      controls.update(dt);
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    observer.observe(container);

    return () => {
      disposed = true;
      abortController.abort();
      if (resumeTimer) clearTimeout(resumeTimer);
      cancelAnimationFrame(animId);
      observer.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
      }
      disposeObject3D(modelGroupRef.current, wireframeLinesRef.current);
      modelGroupRef.current = null;
      if (wireframeMatRef.current) {
        wireframeMatRef.current.dispose();
        wireframeMatRef.current = null;
      }
      floorGeo.dispose();
      floorMat.dispose();
      grid.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compact, modelName, modelUrl, reloadNonce]);

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [showGrid]);

  useEffect(() => {
    applyRenderMode(modelGroupRef.current, wireframe);
  }, [wireframe]);

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden ${
        compact
          ? "rounded-2xl border border-[#F4D9A0]/18 bg-[#0E0B08] h-[300px] sm:h-[340px] w-full"
          : isFullscreen
          ? "h-screen w-screen rounded-none bg-[#0E0B08]"
          : "rounded-3xl border border-[#F4D9A0]/16 bg-[#0E0B08] h-[380px] sm:h-[520px] lg:h-[580px] w-full"
      }`}
    >
      {/* WebGL Canvas */}
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label={modelName || "3D Model Viewer"}
      />

      {/* Top-Right Solid / Wireframe Toggle */}
      <div className="absolute top-3 right-3 z-10 inline-flex rounded-full mocha-glass border border-[#F4D9A0]/20 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setWireframe(false)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
            !wireframe
              ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907] font-semibold"
              : "text-[#F5EBDD]/75 hover:text-[#FFF8ED]"
          }`}
        >
          <Box className="h-3 w-3" />
          Solid
        </button>
        <button
          type="button"
          onClick={() => setWireframe(true)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
            wireframe
              ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907] font-semibold"
              : "text-[#F5EBDD]/75 hover:text-[#FFF8ED]"
          }`}
        >
          <Grid3x3 className="h-3 w-3" />
          Wireframe
        </button>
      </div>

      {/* Left Vertical Studio Toolbar */}
      <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1 rounded-2xl mocha-glass border border-[#F4D9A0]/20 p-1.5 backdrop-blur-md">
        {!compact && (
          <span
            title="Drag to spin or move your 3D model"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#F4D9A0] bg-[#21170F]"
          >
            <Move className="h-3.5 w-3.5" />
          </span>
        )}
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          title={autoRotate ? "Pause 360° Rotation" : "Start 360° Rotation"}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer ${
            autoRotate
              ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907]"
              : "text-[#F5EBDD]/80 hover:bg-[#584632]/40 hover:text-[#FFF8ED]"
          }`}
        >
          {autoRotate ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={resetCamera}
          title="Reset View"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#F5EBDD]/80 hover:bg-[#584632]/40 hover:text-[#FFF8ED] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomCamera(0.82)}
          title="Zoom In"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#F5EBDD]/80 hover:bg-[#584632]/40 hover:text-[#FFF8ED] transition-colors cursor-pointer"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomCamera(1.22)}
          title="Zoom Out"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#F5EBDD]/80 hover:bg-[#584632]/40 hover:text-[#FFF8ED] transition-colors cursor-pointer"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        {!compact && (
          <>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title="Show or Hide Floor Grid"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                showGrid
                  ? "bg-gradient-to-r from-[#F4D9A0] to-[#B98245] text-[#0B0907]"
                  : "text-[#F5EBDD]/80 hover:bg-[#584632]/40 hover:text-[#FFF8ED]"
              }`}
            >
              <Grid3x3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#F5EBDD]/80 hover:bg-[#584632]/40 hover:text-[#FFF8ED] transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </>
        )}
      </div>

      {/* Bottom Controls Legend */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-2.5 rounded-full border border-[#F4D9A0]/16 bg-[#0B0907]/80 px-3.5 py-1 text-[11px] text-[#F5EBDD]/75 backdrop-blur-md whitespace-nowrap">
        <span>Drag for 360° spin</span>
        <span className="text-[#F4D9A0]/40">&bull;</span>
        <span>Scroll to zoom</span>
      </div>

      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0907]/85 backdrop-blur-xs">
          <Loader2 className="h-7 w-7 animate-spin text-[#F4D9A0]" />
          <p className="mt-2.5 text-xs text-[#FFF8ED]">Loading your 3D model...</p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0B0907]/92 p-6 text-center">
          <p className="text-xs sm:text-sm font-medium text-[#F2B5AF]">{error}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D9A0]/30 bg-[#21170F] px-4 py-1.5 text-xs font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/60 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#F4D9A0]" />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
