import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Box, RotateCcw } from "lucide-react";
import {
  applyRenderMode,
  attachWireframeLines,
  createWireframeLineMaterial,
} from "../utils/wireframeGeometry";

/**
 * Lightweight interactive Three.js luxury studio sculpture/camera centerpiece
 * allowing visitors to rotate, zoom, and toggle wireframe directly in the hero.
 */
export function HeroInteractiveModel({
  heightClass = "h-[340px] sm:h-[410px]",
  badgeText,
}: {
  heightClass?: string;
  badgeText?: string;
} = {}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const [wireframe, setWireframe] = useState(false);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const width = container.clientWidth || 460;
    const height = container.clientHeight || 400;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(2.35, 1.35, 2.75);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    const autoRotatePref = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.autoRotate = autoRotatePref;
    controls.autoRotateSpeed = 1.25;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 5.4;
    controls.enablePan = false;
    controlsRef.current = controls;

    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    const onStart = () => {
      if (resumeTimer) clearTimeout(resumeTimer);
      controls.autoRotate = false;
    };
    const onEnd = () => {
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        controls.autoRotate = autoRotatePref;
      }, 1400);
    };
    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);

    // Warm champagne-gold & espresso lighting
    scene.add(new THREE.AmbientLight(0xfff8ed, 0.65));

    const keyLight = new THREE.SpotLight(0xf4d9a0, 36, 16, Math.PI / 4, 0.5, 1.3);
    keyLight.position.set(3.4, 4.6, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc8792c, 1.25);
    rimLight.position.set(-3.2, 2.0, -3.0);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xf5ebdd, 0.55);
    fillLight.position.set(-2.5, 1.2, 3.0);
    scene.add(fillLight);

    // Sculptural Precision Camera + Pedestal
    const group = new THREE.Group();

    const espressoBody = new THREE.MeshStandardMaterial({
      color: 0x1a130e,
      roughness: 0.44,
      metalness: 0.42,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x0e0b09,
      roughness: 0.84,
      metalness: 0.1,
    });
    const champagneGold = new THREE.MeshStandardMaterial({
      color: 0xf4d9a0,
      roughness: 0.24,
      metalness: 0.88,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xb98245,
      roughness: 0.3,
      metalness: 0.82,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x241911,
      roughness: 0.06,
      metalness: 0.94,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.9, 0.56), leatherMat);
    group.add(chassis);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.58), espressoBody);
    topPlate.position.y = 0.51;
    group.add(topPlate);

    const bottomRim = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.58), bronzeMat);
    bottomRim.position.y = -0.48;
    group.add(bottomRim);

    const outerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.41, 0.43, 0.42, 48),
      champagneGold
    );
    outerBarrel.rotation.x = Math.PI / 2;
    outerBarrel.position.set(0.06, -0.04, 0.44);
    group.add(outerBarrel);

    const innerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.36, 0.54, 48),
      espressoBody
    );
    innerBarrel.rotation.x = Math.PI / 2;
    innerBarrel.position.set(0.06, -0.04, 0.51);
    group.add(innerBarrel);

    const frontRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.032, 20, 48),
      champagneGold
    );
    frontRing.position.set(0.06, -0.04, 0.78);
    group.add(frontRing);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, 0.04, 40),
      glassMat
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.06, -0.04, 0.76);
    group.add(lens);

    const vfOuter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.12), bronzeMat);
    vfOuter.position.set(0.54, 0.51, 0.27);
    group.add(vfOuter);

    const vfGlass = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.13), glassMat);
    vfGlass.position.set(0.54, 0.51, 0.275);
    group.add(vfGlass);

    const dialA = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 32), champagneGold);
    dialA.position.set(-0.46, 0.67, 0.02);
    group.add(dialA);

    const dialB = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 32), bronzeMat);
    dialB.position.set(-0.18, 0.66, 0.04);
    group.add(dialB);

    // Floating orbital golden ring around camera
    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.012, 12, 96),
      bronzeMat
    );
    orbitRing.rotation.x = Math.PI / 2.25;
    orbitRing.position.y = -0.58;
    group.add(orbitRing);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.28, 0.22, 64),
      new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.88, metalness: 0.12 })
    );
    plinth.position.y = -0.7;
    group.add(plinth);

    const wireframeLines: THREE.LineSegments[] = [];
    const lineMat = createWireframeLineMaterial();
    attachWireframeLines(group, lineMat, wireframeLines);
    applyRenderMode(group, wireframe);

    scene.add(group);
    groupRef.current = group;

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
      if (resumeTimer) clearTimeout(resumeTimer);
      cancelAnimationFrame(animId);
      observer.disconnect();
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      for (const line of wireframeLines) {
        line.geometry.dispose();
      }
      lineMat.dispose();
      group.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
        if (m.isMesh && m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    applyRenderMode(groupRef.current, wireframe);
  }, [wireframe]);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(2.35, 1.35, 2.75);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
  };

  return (
    <div className={`relative ${heightClass} w-full`}>
      <div
        ref={hostRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D showcase model"
      />

      {badgeText && (
        <span className="pointer-events-none absolute top-3 left-3 rounded-full border border-[#F4D9A0]/20 bg-[#0B0907]/80 px-3 py-1 text-[11px] font-medium text-[#F4D9A0] backdrop-blur-md">
          {badgeText}
        </span>
      )}

      {/* Minimal Floating Controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full border border-[#F4D9A0]/20 bg-[#21170F]/80 px-2 py-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setWireframe((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            wireframe
              ? "bg-[#F4D9A0] text-[#0B0907]"
              : "text-[#F5EBDD] hover:text-[#FFF8ED]"
          }`}
        >
          <Box className="h-3 w-3" />
          {wireframe ? "Outline" : "Solid"}
        </button>
        <button
          type="button"
          onClick={resetCamera}
          title="Reset 3D view"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#F4D9A0] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[#F4D9A0]/15 bg-[#0B0907]/75 px-3.5 py-1 text-[11px] text-[#F5EBDD]/80 backdrop-blur-md whitespace-nowrap">
        Drag to rotate &bull; Scroll to zoom
      </div>
    </div>
  );
}
