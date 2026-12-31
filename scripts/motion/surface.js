// Vertical support from the actual GLB. Cache a triangle index in the XZ
// plane for meshes that stay rigid for the duration of a take. Heights come
// from barycentric interpolation, including uneven flagstones and wood.
import { Vector3 } from "three";

export function topOf(mesh, { low = -Infinity, high = Infinity, cell = 0.06 } = {}) {
  const cells = new Map(), count = mesh.geometry.attributes.position.count;
  const idx = mesh.geometry.index?.array, n = idx?.length ?? count;
  const at = i => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld);
  const p = Array.from({ length: count }, (_, i) => at(i));
  const grid = x => Math.floor(x / cell), key = (x, z) => x * 16384 + z;
  for (let i = 0; i < n; i += 3) {
    const a = p[idx ? idx[i] : i], b = p[idx ? idx[i + 1] : i + 1], c = p[idx ? idx[i + 2] : i + 2];
    if (Math.max(a.y, b.y, c.y) < low || Math.min(a.y, b.y, c.y) > high) continue;
    const x0 = grid(Math.min(a.x, b.x, c.x)), x1 = grid(Math.max(a.x, b.x, c.x));
    const z0 = grid(Math.min(a.z, b.z, c.z)), z1 = grid(Math.max(a.z, b.z, c.z));
    const u = b.clone().sub(a), v = c.clone().sub(a);
    const det = u.x * v.z - v.x * u.z;
    if (Math.abs(det) < 1e-12) continue;
    const tri = { a, u, v, det };
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = key(x, z);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(tri);
    }
  }
  return (x, z) => {
    const tris = cells.get(key(grid(x), grid(z)));
    if (!tris) return -Infinity;
    let y = -Infinity;
    for (const { a, u, v, det } of tris) {
      const dx = x - a.x, dz = z - a.z;
      const s = (dx * v.z - dz * v.x) / det;
      if (s < -1e-7 || s > 1.0000001) continue;
      const t = (dz * u.x - dx * u.z) / det;
      if (t < -1e-7 || s + t > 1.0000001) continue;
      const h = a.y + u.y * s + v.y * t;
      if (h > y && h <= high && h >= low) y = h;
    }
    return y;
  };
}

// Thin a large test patch by spatial cell, keeping the bottom of each cell
// in the starting pose. Dense verification keeps all selected vertices.
export function sampleSet(mesh, select, cell = 0) {
  const cells = new Map(), p = new Vector3();
  const bucket = x => Math.floor(x / cell);
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
    mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
    const tag = select(p, i);
    if (tag == null) continue;
    const key = cell ? [tag, bucket(p.x), bucket(p.y), bucket(p.z)].join("/") : i;
    if ((cells.get(key)?.height ?? Infinity) > p.y)
      cells.set(key, { i, tag, height: p.y, at: p.clone(), p: p.clone() });
  }
  const points = Array.from(cells.values());
  if (!points.length) throw Error("No samples in " + mesh.name);
  return () => {
    for (const row of points) mesh.getVertexPosition(row.i, row.p).applyMatrix4(mesh.matrixWorld);
    return points;
  };
}
