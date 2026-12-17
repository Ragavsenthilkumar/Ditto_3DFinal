import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ArrowRight, Box, Grid3x3, RotateCcw, X } from "lucide-react";
import { Link } from "react-router-dom";
import {
  applyRenderMode,
  attachWireframeLines,
  createWireframeLineMaterial,
} from "../utils/wireframeGeometry";

interface DemoStudioModalProps {
  open: boolean;
  onClose: () => void;
}

const DEMO_STEPS = [
  {
    step: "01",
    title: "Upload Your Photo",
    detail: "Choose a clear JPG or PNG photo of any everyday object or product.",
  },
  {
    step: "02",
    title: "Remove Background",
    detail: "Ditto3D lifts your main subject cleanly away from its background.",
  },
  {
    step: "03",
    title: "AI-Powered 3D Creation",
    detail: "Turn your flat photo into a detailed 3D model from all sides.",
  },
  {
    step: "04",
    title: "Preview & Download",
    detail: "Spin your model around to check every angle, then download it.",
  },
];

function buildStudioCameraMesh(): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x21170f,
    metalness: 0.42,
    roughness: 0.44,
  });
  const topPlateMat = new THREE.MeshStandardMaterial({
    color: 0x584632,
    metalness: 0.65,
    roughness: 0.28,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xf4d9a0,
    metalness: 0.88,
    roughness: 0.2,
  });
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb98245,
    metalness: 0.78,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0907,
    metalness: 0.15,
    roughness: 0.06,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.32, 0.78), bodyMat);
  body.castShadow = true;
  group.add(body);

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 1.28, 24),
    bodyMat
  );
  grip.position.set(0.84, 0, 0.24);
  group.add(grip);

  const topPlate = new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.28, 0.8),
    topPlateMat
  );
  topPlate.position.set(0, 0.76, 0);
  group.add(topPlate);

  const viewfinder = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.24, 0.56),
    topPlateMat
  );
  viewfinder.position.set(-0.52, 0.96, -0.04);
  group.add(viewfinder);

  const dialPrimary = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.16, 28),
    bronzeMat
  );
  dialPrimary.position.set(0.56, 0.96, 0.02);
  group.add(dialPrimary);

  const dialSecondary = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.14, 24),
    darkBronzeMat
  );
  dialSecondary.position.set(0.12, 0.95, 0.05);
  group.add(dialSecondary);

  const shutter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.1, 20),
    bronzeMat
  );
  shutter.position.set(0.88, 0.93, 0.2);
  group.add(shutter);

  const barrelBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.58, 0.45, 42),
    topPlateMat
  );
  barrelBase.rotation.x = Math.PI / 2;
  barrelBase.position.set(0.02, -0.04, 0.56);
  group.add(barrelBase);

  const focusRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.52, 0.42, 42),
    bodyMat
  );
  focusRing.rotation.x = Math.PI / 2;
  focusRing.position.set(0.02, -0.04, 0.88);
  group.add(focusRing);

  const goldRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.51, 0.026, 16, 48),
    bronzeMat
  );
  goldRing.position.set(0.02, -0.04, 0.72);
  group.add(goldRing);

  const frontRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.022, 16, 48),
    bronzeMat
  );
  frontRing.position.set(0.02, -0.04, 1.09);
  group.add(frontRing);

  const lensGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.08, 36),
    glassMat
  );
  lensGlass.rotation.x = Math.PI / 2;
  lensGlass.position.set(0.02, -0.04, 1.06);
  group.add(lensGlass);

  return group;
}

export function DemoStudioModal({ open, onClose }: DemoStudioModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const [wireframe, setWireframe] = useState(false);

  useEffect(() => {
    if (!open || !containerRef.current) return;
    const container = containerRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120d09);

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(2.9, 1.7, 3.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.4;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.0;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xf5ebdd, 0.55));
    const keyLight = new THREE.DirectionalLight(0xf4d9a0, 2.3);
    keyLight.position.set(4, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc8792c, 1.4);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xfff8ed, 1.1, 12);
    fillLight.position.set(0, -1.5, 4);
    scene.add(fillLight);

    const studioFloorRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.54, 64),
      new THREE.MeshBasicMaterial({
        color: 0xb98245,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.38,
      })
    );
    studioFloorRing.rotation.x = -Math.PI / 2;
    studioFloorRing.position.y = -0.85;
    scene.add(studioFloorRing);

    const modelGroup = buildStudioCameraMesh();
    const wireframeLines: THREE.LineSegments[] = [];
    const lineMat = createWireframeLineMaterial();
    attachWireframeLines(modelGroup, lineMat, wireframeLines);
    applyRenderMode(modelGroup, wireframe);
    groupRef.current = modelGroup;
    scene.add(modelGroup);

    const resizeObserver = new ResizeObserver((entries) => {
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
    resizeObserver.observe(container);

    let frameId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      controls.update(dt);
      renderer.render(scene, camera);
    };
    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      for (const line of wireframeLines) {
        line.geometry.dispose();
      }
      lineMat.dispose();
      modelGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
        if (m.isMesh && m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  useEffect(() => {
    applyRenderMode(groupRef.current, wireframe);
  }, [wireframe]);

  if (!open) return null;

  const handleResetView = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(2.9, 1.7, 3.6);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0907]/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-modal-title"
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl mocha-glass border border-[#F4D9A0]/25 shadow-[0_32px_90px_rgba(0,0,0,0.8)]">
        <div className="flex items-center justify-between border-b border-[#F4D9A0]/12 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#21170F] text-[#F4D9A0]">
              <Box className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="demo-modal-title"
                className="font-serif-display text-lg font-semibold text-[#FFF8ED]"
              >
                Ditto3D Interactive Studio Demo
              </h2>
              <p className="text-xs text-[#F5EBDD]/65">
                Drag to spin, scroll to zoom, or switch between solid and outline views
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo preview"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F4D9A0]/18 bg-[#21170F] text-[#F5EBDD]/70 hover:text-[#FFF8ED] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-12">
          <div className="relative md:col-span-7 h-72 sm:h-96 bg-[#120D09] border-b md:border-b-0 md:border-r border-[#F4D9A0]/12">
            <div ref={containerRef} className="h-full w-full" />

            <div className="absolute bottom-3.5 left-3.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWireframe((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  wireframe
                    ? "border-[#F4D9A0]/50 bg-[#584632]/50 text-[#F4D9A0]"
                    : "border-[#F4D9A0]/18 bg-[#0B0907]/85 text-[#F5EBDD]/80 hover:text-[#FFF8ED]"
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" />
                Outline
              </button>
              <button
                type="button"
                onClick={handleResetView}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D9A0]/18 bg-[#0B0907]/85 px-3 py-1.5 text-xs font-medium text-[#F5EBDD]/80 hover:text-[#FFF8ED] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="md:col-span-5 p-6 flex flex-col justify-between gap-6 bg-[#140F0A]/70">
            <div className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4D9A0]">
                Studio Workflow
              </p>
              <div className="space-y-3">
                {DEMO_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl border border-[#F4D9A0]/12 bg-[#21170F]/65 px-3.5 py-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FFF8ED]">
                      <span className="text-[#F4D9A0]">{item.step}</span>
                      <span>{item.title}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#F5EBDD]/65">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Link
              to="/generate"
              onClick={onClose}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-5 py-3 text-sm font-semibold text-[#0B0907] shadow-[0_10px_28px_rgba(244,217,160,0.2)] hover:brightness-105 transition-all"
            >
              Start Creating Free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
