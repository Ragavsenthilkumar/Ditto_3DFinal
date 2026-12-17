import * as THREE from "three";

const DEFAULT_CLUSTER_RESOLUTION = 32;
const DENSE_TRIANGLE_THRESHOLD = 8000;

export function createWireframeLineMaterial(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: 0xe5bd7c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
}

/**
 * Derive genuine wireframe-only edges from real mesh triangles.
 * - Low/medium poly meshes (<= 8,000 triangles) use WireframeGeometry directly.
 * - Ultra-dense neural/photogrammetry scans (> 8,000 triangles) run O(V + F)
 *   spatial vertex clustering so individual triangular connections remain open
 *   and transparent against the dark studio background instead of overlapping
 *   into a dense white silhouette.
 */
export function buildWireframeEdgeGeometry(
  geometry: THREE.BufferGeometry,
  clusterResolution = DEFAULT_CLUSTER_RESOLUTION
): THREE.BufferGeometry {
  const pos = geometry.getAttribute("position");
  if (!pos || pos.count < 3) {
    return new THREE.WireframeGeometry(geometry);
  }

  const index = geometry.getIndex();
  const triCount = Math.floor((index ? index.count : pos.count) / 3);
  if (triCount <= DENSE_TRIANGLE_THRESHOLD) {
    return new THREE.WireframeGeometry(geometry);
  }

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) {
    return new THREE.WireframeGeometry(geometry);
  }

  const G = Math.max(8, clusterResolution);
  const minX = box.min.x;
  const minY = box.min.y;
  const minZ = box.min.z;
  const span = Math.max(
    box.max.x - minX,
    box.max.y - minY,
    box.max.z - minZ,
    1e-5
  );
  const scaleToGrid = (G - 1e-4) / span;

  const vertCount = pos.count;
  const vertToCluster = new Int32Array(vertCount);
  const cellToCluster = new Map<number, number>();
  const sumX: number[] = [];
  const sumY: number[] = [];
  const sumZ: number[] = [];
  const counts: number[] = [];

  for (let i = 0; i < vertCount; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ix = Math.min(G - 1, Math.max(0, Math.floor((x - minX) * scaleToGrid)));
    const iy = Math.min(G - 1, Math.max(0, Math.floor((y - minY) * scaleToGrid)));
    const iz = Math.min(G - 1, Math.max(0, Math.floor((z - minZ) * scaleToGrid)));
    const cellKey = (ix * G + iy) * G + iz;

    let cid = cellToCluster.get(cellKey);
    if (cid === undefined) {
      cid = counts.length;
      cellToCluster.set(cellKey, cid);
      sumX.push(x);
      sumY.push(y);
      sumZ.push(z);
      counts.push(1);
    } else {
      sumX[cid] += x;
      sumY[cid] += y;
      sumZ[cid] += z;
      counts[cid] += 1;
    }
    vertToCluster[i] = cid;
  }

  const numClusters = counts.length;
  const clusterPts = new Float32Array(numClusters * 3);
  for (let cid = 0; cid < numClusters; cid++) {
    const inv = 1 / counts[cid];
    clusterPts[cid * 3] = sumX[cid] * inv;
    clusterPts[cid * 3 + 1] = sumY[cid] * inv;
    clusterPts[cid * 3 + 2] = sumZ[cid] * inv;
  }

  const stride = numClusters + 1;
  const edgeSet = new Set<number>();
  const edgeVerts: number[] = [];

  const addEdge = (u: number, v: number) => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    const eKey = lo * stride + hi;
    if (edgeSet.has(eKey)) return;
    edgeSet.add(eKey);
    const lo3 = lo * 3;
    const hi3 = hi * 3;
    edgeVerts.push(
      clusterPts[lo3],
      clusterPts[lo3 + 1],
      clusterPts[lo3 + 2],
      clusterPts[hi3],
      clusterPts[hi3 + 1],
      clusterPts[hi3 + 2]
    );
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const a = vertToCluster[i0];
    const b = vertToCluster[i1];
    const c = vertToCluster[i2];
    if (a === b || b === c || c === a) continue;
    addEdge(a, b);
    addEdge(b, c);
    addEdge(c, a);
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(edgeVerts, 3));
  return out;
}

/**
 * Attach a real Three.js LineSegments wireframe object for every mesh under root.
 * Solid meshes and their original materials stay untouched; applyRenderMode
 * switches cleanly between solid surfaces and wireframe-only line edges.
 */
export function attachWireframeLines(
  root: THREE.Object3D,
  lineMat: THREE.LineBasicMaterial,
  wireframeLines: THREE.LineSegments[]
) {
  wireframeLines.length = 0;
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();

  const sourceMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      sourceMeshes.push(mesh);
    }
  });

  for (const mesh of sourceMeshes) {
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          m.side = THREE.DoubleSide;
          m.needsUpdate = true;
        });
      } else {
        mesh.material.side = THREE.DoubleSide;
        mesh.material.needsUpdate = true;
      }
    }

    const wireGeo = buildWireframeEdgeGeometry(mesh.geometry);
    const lines = new THREE.LineSegments(wireGeo, lineMat);
    lines.visible = false;
    lines.renderOrder = 2;

    relMatrix.multiplyMatrices(rootInv, mesh.matrixWorld);
    relMatrix.decompose(pos, quat, scl);
    lines.position.copy(pos);
    lines.quaternion.copy(quat);
    lines.scale.copy(scl);

    root.add(lines);
    mesh.userData.dittoWireLines = lines;
    wireframeLines.push(lines);
  }
}

export function applyRenderMode(root: THREE.Object3D | null, wireframe: boolean) {
  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const wireLines = mesh.userData.dittoWireLines as THREE.LineSegments | undefined;
    if (wireLines) {
      mesh.visible = !wireframe;
      wireLines.visible = wireframe;
    }
  });
}
