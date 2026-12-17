import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js'
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react'

export type SampleSculptureKind =
  | 'vessel'
  | 'chair'
  | 'headphones'
  | 'car'
  | 'sculpture'
  | 'lamp'
  | 'camera'
  | 'totem'

export interface ModelViewer3DProps {
  /** URL to a real GLB or PLY file (e.g. /api/mesh/{id}/preview or blob URL) */
  modelUrl?: string | null
  /** Optional file extension hint for blob URLs ('glb' | 'gltf' | 'ply') */
  fileExtension?: 'glb' | 'gltf' | 'ply'
  /** Illustrative sample geometry shown only when no real modelUrl is provided */
  sampleKind?: SampleSculptureKind
  /** Lighting preset controlled by Easy Settings or viewer toolbar */
  lightingPreset?: 'neutral-studio' | 'warm-gold' | 'soft-ivory'
  /** Detail/surface mode */
  wireframe?: boolean
  /** Initial auto-rotate state */
  autoRotate?: boolean
  /** Controlled auto-rotate override */
  controlledAutoRotate?: boolean
  /** Height class for the canvas container */
  heightClass?: string
  /** Optional badge label override */
  badgeLabel?: string
  /** Whether the displayed item is an illustrative sample */
  isIllustrativeSample?: boolean
  /** Show compact overlay controls */
  showControls?: boolean
  /** Optional callback for fullscreen / zoom feedback */
  onModelLoaded?: () => void
  onModelError?: () => void
}

function buildIllustrativeSampleGroup(kind: SampleSculptureKind): THREE.Group {
  const group = new THREE.Group()

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E8C589'),
    metalness: 0.72,
    roughness: 0.24,
  })
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#A87239'),
    metalness: 0.65,
    roughness: 0.34,
  })
  const espressoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3A281A'),
    metalness: 0.35,
    roughness: 0.45,
  })
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F5EBDD'),
    metalness: 0.12,
    roughness: 0.38,
  })

  switch (kind) {
    case 'chair': {
      // Sculptural lounge chair
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 1.0), ivoryMat)
      seat.position.set(0, -0.1, 0)
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.16), ivoryMat)
      back.position.set(0, 0.34, -0.44)
      back.rotation.x = -0.14
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.86), bronzeMat)
      cushion.position.set(0, 0.02, 0.02)
      const legGeo = new THREE.CylinderGeometry(0.04, 0.03, 0.52, 16)
      const offsets: [number, number, number][] = [
        [-0.46, -0.4, -0.4],
        [0.46, -0.4, -0.4],
        [-0.46, -0.4, 0.4],
        [0.46, -0.4, 0.4],
      ]
      offsets.forEach(([x, y, z]) => {
        const leg = new THREE.Mesh(legGeo, goldMat)
        leg.position.set(x, y, z)
        group.add(leg)
      })
      group.add(seat, back, cushion)
      break
    }
    case 'headphones': {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.07, 20, 48, Math.PI),
        goldMat
      )
      band.position.y = 0.05
      const cupGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 28)
      const leftCup = new THREE.Mesh(cupGeo, espressoMat)
      leftCup.rotation.z = Math.PI / 2
      leftCup.position.set(-0.68, -0.08, 0)
      const rightCup = leftCup.clone()
      rightCup.position.set(0.68, -0.08, 0)
      const ringGeo = new THREE.TorusGeometry(0.26, 0.04, 16, 36)
      const leftRing = new THREE.Mesh(ringGeo, bronzeMat)
      leftRing.rotation.y = Math.PI / 2
      leftRing.position.set(-0.58, -0.08, 0)
      const rightRing = leftRing.clone()
      rightRing.position.set(0.58, -0.08, 0)
      group.add(band, leftCup, rightCup, leftRing, rightRing)
      break
    }
    case 'car': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.42, 0.86), bronzeMat)
      body.position.y = -0.06
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.74), goldMat)
      cabin.position.set(-0.08, 0.26, 0)
      const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 24)
      const wheelCoords: [number, number, number][] = [
        [-0.55, -0.28, 0.44],
        [0.55, -0.28, 0.44],
        [-0.55, -0.28, -0.44],
        [0.55, -0.28, -0.44],
      ]
      wheelCoords.forEach(([x, y, z]) => {
        const w = new THREE.Mesh(wheelGeo, espressoMat)
        w.rotation.x = Math.PI / 2
        w.position.set(x, y, z)
        group.add(w)
      })
      group.add(body, cabin)
      break
    }
    case 'lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.12, 32), espressoMat)
      base.position.y = -0.62
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.82, 20), goldMat)
      stem.position.y = -0.18
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.56, 0.48, 36, 1, false),
        ivoryMat
      )
      shade.position.y = 0.36
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 20), goldMat)
      finial.position.y = 0.65
      group.add(base, stem, shade, finial)
      break
    }
    case 'camera': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.84, 0.54), espressoMat)
      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.16, 0.54), goldMat)
      topPlate.position.y = 0.44
      const lensOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.42, 32), goldMat)
      lensOuter.rotation.x = Math.PI / 2
      lensOuter.position.set(0.08, -0.02, 0.42)
      const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 28), bronzeMat)
      lensGlass.rotation.x = Math.PI / 2
      lensGlass.position.set(0.08, -0.02, 0.62)
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 20), bronzeMat)
      dial.position.set(-0.38, 0.56, 0)
      group.add(body, topPlate, lensOuter, lensGlass, dial)
      break
    }
    case 'totem': {
      const cube = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), goldMat)
      cube.position.y = 0.22
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.06, 20, 48), bronzeMat)
      ring.rotation.x = Math.PI / 3
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.22, 32), espressoMat)
      base.position.y = -0.58
      group.add(cube, ring, base)
      break
    }
    case 'sculpture': {
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.46, 0.15, 128, 28), goldMat)
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.18, 36), espressoMat)
      plinth.position.y = -0.74
      group.add(knot, plinth)
      break
    }
    case 'vessel':
    default: {
      // Sculptural faceted golden-bronze ceramic/botanical form with orbital ring
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 2), goldMat)
      core.scale.set(1.0, 1.12, 1.0)
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.032, 18, 72), bronzeMat)
      collar.rotation.x = 1.18
      collar.rotation.y = 0.42
      const collarInner = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.02, 16, 64), ivoryMat)
      collarInner.rotation.x = -0.95
      collarInner.rotation.z = 0.35
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.12, 40), espressoMat)
      pedestal.position.y = -0.82
      group.add(core, collar, collarInner, pedestal)
      break
    }
  }

  return group
}

export const ModelViewer3D: React.FC<ModelViewer3DProps> = ({
  modelUrl,
  fileExtension,
  sampleKind = 'vessel',
  lightingPreset = 'neutral-studio',
  wireframe = false,
  autoRotate: initialAutoRotate = true,
  controlledAutoRotate,
  heightClass = 'h-[360px] sm:h-[420px]',
  badgeLabel,
  isIllustrativeSample,
  showControls = true,
  onModelLoaded,
  onModelError,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const defaultCameraPosRef = useRef(new THREE.Vector3(2.2, 1.35, 2.5))
  const modelGroupRef = useRef<THREE.Group | null>(null)
  const lightsRef = useRef<{
    ambient: THREE.AmbientLight
    key: THREE.DirectionalLight
    fill: THREE.DirectionalLight
    rim: THREE.PointLight
  } | null>(null)

  const [isAutoRotate, setIsAutoRotate] = useState(initialAutoRotate)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)

  const effectiveAutoRotate =
    controlledAutoRotate !== undefined ? controlledAutoRotate : isAutoRotate

  const wireframeRef = useRef(wireframe)
  const autoRotateRef = useRef(effectiveAutoRotate)
  const onLoadedRef = useRef(onModelLoaded)
  const onErrorRef = useRef(onModelError)

  useEffect(() => {
    wireframeRef.current = wireframe
  }, [wireframe])

  useEffect(() => {
    autoRotateRef.current = effectiveAutoRotate
  }, [effectiveAutoRotate])

  useEffect(() => {
    onLoadedRef.current = onModelLoaded
    onErrorRef.current = onModelError
  }, [onModelLoaded, onModelError])

  // Sync wireframe mode onto current meshes
  useEffect(() => {
    const group = modelGroupRef.current
    if (!group) return
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        mats.forEach((m) => {
          if (m && 'wireframe' in m) {
            ;(m as THREE.MeshStandardMaterial).wireframe = wireframe
            m.needsUpdate = true
          }
        })
      }
    })
  }, [wireframe])

  // Sync lighting preset
  useEffect(() => {
    const lights = lightsRef.current
    if (!lights) return
    if (lightingPreset === 'soft-ivory') {
      lights.ambient.color.set('#FFF8ED')
      lights.ambient.intensity = 1.0
      lights.key.color.set('#FFFDF8')
      lights.key.intensity = 1.75
      lights.fill.color.set('#F5EBDD')
      lights.fill.intensity = 0.95
      lights.rim.color.set('#FFFFFF')
      lights.rim.intensity = 1.1
    } else if (lightingPreset === 'warm-gold') {
      lights.ambient.color.set('#F5EBDD')
      lights.ambient.intensity = 0.85
      lights.key.color.set('#F4D9A0')
      lights.key.intensity = 1.9
      lights.fill.color.set('#E8C589')
      lights.fill.intensity = 0.85
      lights.rim.color.set('#FFF8ED')
      lights.rim.intensity = 1.2
    } else {
      // Neutral balanced studio lighting: preserves true object hues without warm/amber tint
      lights.ambient.color.set('#FFFFFF')
      lights.ambient.intensity = 0.95
      lights.key.color.set('#FFFFFF')
      lights.key.intensity = 1.45
      lights.fill.color.set('#F4F6FA')
      lights.fill.intensity = 0.85
      lights.rim.color.set('#FFFFFF')
      lights.rim.intensity = 0.95
    }
  }, [lightingPreset])

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = effectiveAutoRotate
    }
  }, [effectiveAutoRotate])

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === wrapperRef.current))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let disposed = false
    let animId = 0

    const width = container.clientWidth || 480
    const height = container.clientHeight || 380

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 100)
    camera.position.copy(defaultCameraPosRef.current)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1.0
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.autoRotate = autoRotateRef.current
    controls.autoRotateSpeed = 1.35
    controls.minDistance = 0.9
    controls.maxDistance = 9
    controlsRef.current = controls

    // Neutral physically balanced studio lights (prevents warm/amber colour cast)
    const ambient = new THREE.AmbientLight('#FFFFFF', 0.95)
    const key = new THREE.DirectionalLight('#FFFFFF', 1.45)
    key.position.set(3.5, 4.5, 3.8)
    const fill = new THREE.DirectionalLight('#F4F6FA', 0.85)
    fill.position.set(-4.0, 1.5, -2.5)
    const rim = new THREE.PointLight('#FFFFFF', 0.95, 16)
    rim.position.set(0.4, 2.8, -3.5)
    scene.add(ambient, key, fill, rim)
    lightsRef.current = { ambient, key, fill, rim }

    // Subtle studio floor ring
    const floorRingGeo = new THREE.RingGeometry(0.88, 0.91, 64)
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: '#F4D9A0',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    })
    const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat)
    floorRing.rotation.x = -Math.PI / 2
    floorRing.position.y = -0.95
    scene.add(floorRing)

    const fitAndMountGroup = (rootGroup: THREE.Group) => {
      if (disposed) return
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current)
      }

      const box = new THREE.Box3().setFromObject(rootGroup)
      const size = new THREE.Vector3()
      const center = new THREE.Vector3()
      box.getSize(size)
      box.getCenter(center)

      const maxDim = Math.max(size.x, size.y, size.z, 0.001)
      const targetSize = 1.55
      const scale = targetSize / maxDim
      rootGroup.scale.setScalar(scale)
      rootGroup.position.set(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale
      )

      rootGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          mats.forEach((m) => {
            if (m && 'wireframe' in m) {
              ;(m as THREE.MeshStandardMaterial).wireframe = wireframeRef.current
            }
          })
        }
      })

      modelGroupRef.current = rootGroup
      scene.add(rootGroup)

      defaultCameraPosRef.current.set(2.1, 1.25, 2.35)
      camera.position.copy(defaultCameraPosRef.current)
      controls.target.set(0, 0, 0)
      controls.update()
    }

    const clearMountedModel = () => {
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current)
        modelGroupRef.current.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh
            m.geometry?.dispose()
            const mats = Array.isArray(m.material) ? m.material : [m.material]
            mats.forEach((mat) => mat?.dispose())
          }
        })
        modelGroupRef.current = null
      }
    }

    const loadSampleFallback = () => {
      const sample = buildIllustrativeSampleGroup(sampleKind)
      fitAndMountGroup(sample)
    }

    const startLoadTimer = window.setTimeout(() => {
      if (disposed) return
      if (modelUrl) {
        clearMountedModel()
        setLoading(true)
        setLoadFailed(false)
        const lowerUrl = modelUrl.toLowerCase().split('?')[0]
        const isPly = fileExtension === 'ply' || lowerUrl.endsWith('.ply')

        if (isPly) {
          const loader = new PLYLoader()
          loader.load(
            modelUrl,
            (geometry) => {
              if (disposed) return
              geometry.computeVertexNormals()
              const mat = new THREE.MeshStandardMaterial({
                color: geometry.hasAttribute('color') ? '#FFFFFF' : '#E8C589',
                vertexColors: geometry.hasAttribute('color'),
                metalness: 0.25,
                roughness: 0.42,
              })
              const mesh = new THREE.Mesh(geometry, mat)
              const g = new THREE.Group()
              g.add(mesh)
              fitAndMountGroup(g)
              setLoading(false)
              onLoadedRef.current?.()
            },
            undefined,
            () => {
              if (disposed) return
              clearMountedModel()
              setLoading(false)
              setLoadFailed(true)
              onErrorRef.current?.()
            }
          )
        } else {
          const loader = new GLTFLoader()
          loader.load(
            modelUrl,
            (gltf) => {
              if (disposed) return
              const root = gltf.scene || new THREE.Group()
              // Ensure consistent sRGB/linear colour management without material tinting
              root.traverse((obj) => {
                if ((obj as THREE.Mesh).isMesh) {
                  const m = obj as THREE.Mesh
                  const hasVertexColors = Boolean(m.geometry?.hasAttribute('color'))
                  if (!m.material) {
                    m.material = new THREE.MeshStandardMaterial({
                      color: hasVertexColors ? '#FFFFFF' : '#E8C589',
                      vertexColors: hasVertexColors,
                      metalness: 0.0,
                      roughness: 0.78,
                    })
                  } else {
                    const mats = Array.isArray(m.material) ? m.material : [m.material]
                    mats.forEach((mat) => {
                      const std = mat as THREE.MeshStandardMaterial
                      if (std.map) {
                        std.map.colorSpace = THREE.SRGBColorSpace
                        std.map.needsUpdate = true
                      }
                      if (hasVertexColors) {
                        std.vertexColors = true
                        std.color?.setHex(0xffffff)
                        if (typeof std.metalness === 'number') std.metalness = 0.0
                        if (typeof std.roughness === 'number') std.roughness = 0.78
                      }
                      std.needsUpdate = true
                    })
                  }
                }
              })
              fitAndMountGroup(root)
              setLoading(false)
              onLoadedRef.current?.()
            },
            undefined,
            () => {
              if (disposed) return
              clearMountedModel()
              setLoading(false)
              setLoadFailed(true)
              onErrorRef.current?.()
            }
          )
        }
      } else {
        setLoadFailed(false)
        setLoading(false)
        loadSampleFallback()
      }
    }, 0)

    const handleResize = () => {
      if (!container || disposed) return
      const w = container.clientWidth || 480
      const h = container.clientHeight || 380
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(container)

    const animate = () => {
      if (disposed) return
      animId = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      disposed = true
      window.clearTimeout(startLoadTimer)
      cancelAnimationFrame(animId)
      resizeObserver.disconnect()
      controls.dispose()
      renderer.dispose()
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh
          mesh.geometry?.dispose()
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          mats.forEach((m) => m?.dispose())
        }
      })
    }
  }, [modelUrl, fileExtension, sampleKind])

  const handleResetView = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(defaultCameraPosRef.current)
      controlsRef.current.target.set(0, 0, 0)
      controlsRef.current.update()
    }
  }

  const toggleFullscreen = async () => {
    if (!wrapperRef.current) return
    try {
      if (document.fullscreenElement === wrapperRef.current) {
        await document.exitFullscreen()
      } else {
        await wrapperRef.current.requestFullscreen()
      }
    } catch {
      // Ignore fullscreen denial on unsupported browsers
    }
  }

  const showSampleBadge =
    isIllustrativeSample !== undefined ? isIllustrativeSample : !modelUrl || loadFailed

  const resolvedBadge =
    badgeLabel ||
    (showSampleBadge ? 'Illustrative Sample' : 'Interactive 3D Model')

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_42%,rgba(88,70,50,0.34),rgba(17,13,10,0.96)_74%)] ${
        isFullscreen ? 'h-screen rounded-none' : heightClass
      }`}
    >
      {/* Subtle studio stage grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(244,217,160,0.22) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* WebGL Canvas mount */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D model preview. Drag to rotate and scroll to zoom."
      />

      {/* Top-left status badge */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F4D9A0]/25 bg-[#140E0A]/80 px-3 py-1 text-[11px] font-medium tracking-wide text-[#F4D9A0] backdrop-blur-md">
          <Sparkles className="h-3 w-3" />
          {resolvedBadge}
        </span>
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0907]/70 backdrop-blur-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#F4D9A0]/25 border-t-[#F4D9A0]" />
          <p className="mt-3 text-xs font-medium text-[#F5EBDD]">
            Loading 3D preview...
          </p>
        </div>
      )}

      {/* Load fallback notice */}
      {loadFailed && (
        <div className="pointer-events-none absolute top-12 left-3.5 rounded-lg border border-[#C8792C]/40 bg-[#21170F]/90 px-3 py-1.5 text-[11px] text-[#F5EBDD]">
          Could not load the saved 3D file, showing sample preview instead.
        </div>
      )}

      {/* Bottom controls */}
      {showControls && (
        <div className="absolute right-3.5 bottom-3.5 left-3.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <span className="hidden sm:inline-block rounded-full border border-[#F4D9A0]/15 bg-[#140E0A]/75 px-3 py-1 text-[11px] text-[#F5EBDD]/75 backdrop-blur-md">
            Drag to rotate • Scroll to zoom
          </span>

          <div className="pointer-events-auto ml-auto flex items-center gap-1.5 rounded-full border border-[#F4D9A0]/20 bg-[#140E0A]/85 p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setIsAutoRotate((v) => !v)}
              title={effectiveAutoRotate ? 'Pause spin' : 'Auto rotate'}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#F5EBDD] transition hover:bg-[#584632]/50 hover:text-[#FFF8ED]"
            >
              {effectiveAutoRotate ? (
                <Pause className="h-3.5 w-3.5 text-[#F4D9A0]" />
              ) : (
                <Play className="h-3.5 w-3.5 text-[#F4D9A0]" />
              )}
              <span className="hidden sm:inline">
                {effectiveAutoRotate ? 'Pause' : 'Spin'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetView}
              title="Reset angle"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#F5EBDD] transition hover:bg-[#584632]/50 hover:text-[#FFF8ED]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#F4D9A0]" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
              className="inline-flex items-center rounded-full px-2 py-1 text-[#F5EBDD] transition hover:bg-[#584632]/50 hover:text-[#FFF8ED]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-[#F4D9A0]" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-[#F4D9A0]" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
