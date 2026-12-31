// A thing to be held, by its real surface: how far a point is from the nearest
// triangle, below zero inside. Asked for thousands of times in one go, so the
// answers are kept in a grid that fills where hands come near.
import { Matrix4, Vector3 } from "three";
const { PI, min, max, atan2, acos, hypot, floor, sqrt } = Math, A = 72, B = 36;

export function shapeOf(object, keep = () => true) {
  const p = new Vector3(), back = new Matrix4(), pos = [], tris = [];
  object.updateMatrixWorld(true);
  back.copy(object.matrixWorld).invert();
  object.traverse((o) => {
    if (!o.isMesh) return;
    const m = back.clone().multiply(o.matrixWorld), a = o.geometry.attributes.position, ix = o.geometry.index, base = pos.length / 3;
    for (let i = 0; i < a.count; i++) p.fromBufferAttribute(a, i).applyMatrix4(m), pos.push(p.x, p.y, p.z);
    const at = (i) => new Vector3().fromArray(pos, i * 3), count = ix ? ix.count : a.count;
    for (let t = 0; t < count; t += 3) { const c = [0, 1, 2].map((k) => base + (ix ? ix.getX(t + k) : t + k)); if (c.map(at).every(keep)) tris.push(c); }
  });
  const lo = new Vector3(9, 9, 9), hi = new Vector3(-9, -9, -9);
  let far = null;
  for (const t of tris) for (const i of t) p.fromArray(pos, i * 3), lo.min(p), hi.max(p);
  const mid = lo.clone().add(hi).multiplyScalar(0.5), size = hi.clone().sub(lo);

  // ---- the nearest triangle, through a tree of boxes
  const nodes = [], centre = tris.map((t) => [0, 1, 2].map((k) => (pos[t[0] * 3 + k] + pos[t[1] * 3 + k] + pos[t[2] * 3 + k]) / 3));
  const grow = (list) => {
    const b = [9, 9, 9, -9, -9, -9];
    for (const i of list) for (const v of tris[i]) for (let k = 0; k < 3; k++) (b[k] = min(b[k], pos[v * 3 + k])), (b[k + 3] = max(b[k + 3], pos[v * 3 + k]));
    const node = { b, list: null, l: null, r: null }; nodes.push(node);
    if (list.length <= 6) node.list = list;
    else { const k = [0, 1, 2].sort((x, y) => b[y + 3] - b[y] - (b[x + 3] - b[x]))[0]; list.sort((x, y) => centre[x][k] - centre[y][k]); const h = list.length >> 1; (node.l = grow(list.slice(0, h))), (node.r = grow(list.slice(h))); }
    return node;
  };
  let tree = null; // only when somebody asks
  const boxFar = (b, x, y, z) => { const dx = max(b[0] - x, 0, x - b[3]), dy = max(b[1] - y, 0, y - b[4]), dz = max(b[2] - z, 0, z - b[5]); return dx * dx + dy * dy + dz * dz; };
  let best = 0;
  // Inside or outside: how much of the view all around a point the surface fills, whole
  // or not at all. Holds for scans with small holes too. Far parts count as one patch.
  function patch(n) {
    const c = [0, 0, 0], a = [0, 0, 0]; let all = 0;
    const add = (x, y, w) => { for (let k = 0; k < 3; k++) (c[k] += x[k] * w), (a[k] += y[k]); all += w; };
    if (n.list) for (const t of n.list) { const [i, j, k] = tris[t].map((v) => v * 3), u = [0, 1, 2].map((m) => pos[j + m] - pos[i + m]), v = [0, 1, 2].map((m) => pos[k + m] - pos[i + m]), f = [(u[1] * v[2] - u[2] * v[1]) / 2, (u[2] * v[0] - u[0] * v[2]) / 2, (u[0] * v[1] - u[1] * v[0]) / 2]; add(centre[t], f, hypot(...f) + 1e-12); }
    else for (const m of [n.l, n.r]) patch(m), add(m.c, m.a, m.w);
    (n.c = c.map((x) => x / all)), (n.a = a), (n.w = all), (n.r2 = 0); for (let k = 0; k < 3; k++) n.r2 += max(n.c[k] - n.b[k], n.b[k + 3] - n.c[k]) ** 2;
    return n;
  }
  function fills(n, x, y, z) {
    const X = n.c[0] - x, Y = n.c[1] - y, Z = n.c[2] - z, d = X * X + Y * Y + Z * Z;
    if (d > 5 * n.r2) return (n.a[0] * X + n.a[1] * Y + n.a[2] * Z) / (d * sqrt(d));
    if (!n.list) return fills(n.l, x, y, z) + fills(n.r, x, y, z);
    let s = 0;
    for (const t of n.list) { const [i, j, k] = tris[t], ax = pos[i * 3] - x, ay = pos[i * 3 + 1] - y, az = pos[i * 3 + 2] - z, bx = pos[j * 3] - x, by = pos[j * 3 + 1] - y, bz = pos[j * 3 + 2] - z, cx = pos[k * 3] - x, cy = pos[k * 3 + 1] - y, cz = pos[k * 3 + 2] - z, la = hypot(ax, ay, az), lb = hypot(bx, by, bz), lc = hypot(cx, cy, cz); s += 2 * atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb); }
    return s;
  }
  function toTriangle(t, x, y, z) { // Ericson, closest point on a triangle
    const [i, j, k] = tris[t], ax = pos[i * 3], ay = pos[i * 3 + 1], az = pos[i * 3 + 2], abx = pos[j * 3] - ax, aby = pos[j * 3 + 1] - ay, abz = pos[j * 3 + 2] - az, acx = pos[k * 3] - ax, acy = pos[k * 3 + 1] - ay, acz = pos[k * 3 + 2] - az;
    const px = x - ax, py = y - ay, pz = z - az, d1 = abx * px + aby * py + abz * pz, d2 = acx * px + acy * py + acz * pz, d3 = d1 - (abx * abx + aby * aby + abz * abz), d4 = d2 - (abx * acx + aby * acy + abz * acz), d5 = d1 - (abx * acx + aby * acy + abz * acz), d6 = d2 - (acx * acx + acy * acy + acz * acz);
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4; let v = 0, w = 0;
    if (d1 <= 0 && d2 <= 0); else if (d3 >= 0 && d4 <= d3) v = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3); else if (d6 >= 0 && d5 <= d6) w = 1; else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6); else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) (w = (d4 - d3) / (d4 - d3 + d5 - d6)), (v = 1 - w); else { const s = 1 / (va + vb + vc); (v = vb * s), (w = vc * s); }
    const qx = px - v * abx - w * acx, qy = py - v * aby - w * acy, qz = pz - v * abz - w * acz, d = qx * qx + qy * qy + qz * qz;
    if (d < best) best = d;
  }
  const walk = (n, x, y, z) => { if (n.list) { for (const i of n.list) toTriangle(i, x, y, z); return; } const l = boxFar(n.l.b, x, y, z), r = boxFar(n.r.b, x, y, z), [a, b, da, db] = l < r ? [n.l, n.r, l, r] : [n.r, n.l, r, l]; if (da < best) walk(a, x, y, z); if (db < best) walk(b, x, y, z); };
  const root = () => (tree ??= patch(grow(tris.map((_, i) => i))));
  const exact = (x, y, z) => { best = 1e9; walk(root(), x, y, z); return (fills(tree, x, y, z) > 2 * PI ? -1 : 1) * sqrt(best); };

  // ---- the grid
  const pad = 0.02, cell = max(0.0009, max(size.x, size.y, size.z) / 140), ox = lo.x - pad, oy = lo.y - pad, oz = lo.z - pad, X = Math.ceil((size.x + 2 * pad) / cell) + 2, Y = Math.ceil((size.y + 2 * pad) / cell) + 2, Z = Math.ceil((size.z + 2 * pad) / cell) + 2;
  let grid = null;
  const steps = [1, -1, X, -X, X * Y, -X * Y];
  const know = (i, j, k) => {
    const n = (k * Y + j) * X + i, v = grid[n]; if (v === v) return v;
    // A neighbour that is known says about how far it is, and mostly on which side.
    const x = ox + i * cell, y = oy + j * cell, z = oz + k * cell; let side = 0; best = 1e9;
    for (const s of steps) { const w = grid[n + s]; if (w === w && w !== undefined) { best = min(best, (Math.abs(w) + cell * 1.01) ** 2); if (Math.abs(w) > cell * 1.01) side = w; } }
    walk(root(), x, y, z); return (grid[n] = (side || (fills(tree, x, y, z) > 2 * PI ? -1 : 1)) < 0 ? -sqrt(best) : sqrt(best));
  };
  const near = (x, y, z) => {
    const u = (x - ox) / cell, v = (y - oy) / cell, w = (z - oz) / cell;
    if (!tris.length) return 9;
    if (u < 0 || v < 0 || w < 0 || u >= X - 1 || v >= Y - 1 || w >= Z - 1) return hypot(max(lo.x - x, 0, x - hi.x), max(lo.y - y, 0, y - hi.y), max(lo.z - z, 0, z - hi.z));
    grid ??= new Float32Array(X * Y * Z).fill(NaN);
    const i = floor(u), j = floor(v), k = floor(w), a = u - i, b = v - j, c = w - k;
    const e = (know(i, j, k) * (1 - a) + know(i + 1, j, k) * a) * (1 - b) + (know(i, j + 1, k) * (1 - a) + know(i + 1, j + 1, k) * a) * b, f = (know(i, j, k + 1) * (1 - a) + know(i + 1, j, k + 1) * a) * (1 - b) + (know(i, j + 1, k + 1) * (1 - a) + know(i + 1, j + 1, k + 1) * a) * b;
    return e * (1 - c) + f * c;
  };

  // ---- and coarsely, by direction from the middle: enough for cloth
  const mark = (q) => { p.subVectors(q, mid); const r = p.length(), a = floor(((atan2(p.z, p.x) / (2 * PI) + 1) % 1) * A) % A, b = min(B - 1, floor((acos(p.y / (r || 1)) / PI) * B)); if (r > far[b * A + a]) far[b * A + a] = r; };
  function around() {
  far = new Float32Array(A * B);
  for (const t of tris) {
    const c = t.map((i) => new Vector3().fromArray(pos, i * 3)), n = min(9, 1 + floor(max(c[0].distanceTo(c[1]), c[1].distanceTo(c[2]), c[2].distanceTo(c[0])) / 0.0025));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) mark(new Vector3().addScaledVector(c[0], i / n).addScaledVector(c[1], j / n).addScaledVector(c[2], (n - i - j) / n));
  }
  for (let r = 0; r < 12; r++) { // what stayed empty takes after its neighbours
    const was = far.slice(); let gaps = 0;
    for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) if (!was[b * A + a]) {
      const l = [was[b * A + ((a + 1) % A)], was[b * A + ((a + A - 1) % A)], b ? was[(b - 1) * A + a] : 0, b < B - 1 ? was[(b + 1) * A + a] : 0].filter(Boolean);
      if (l.length) far[b * A + a] = l.reduce((x, y) => x + y) / l.length; else gaps++;
    }
    if (!gaps) break;
  }
  }
  const radius = (x, y, z, r) => {
    const a = (((atan2(z, x) / (2 * PI) + 1) % 1) * A - 0.5 + A) % A, b = max(0, min(B - 1.001, (acos(max(-1, min(1, y / r))) / PI) * B - 0.5)), i = floor(a) % A, j = floor(b), f = a - floor(a), g = b - j, i2 = (i + 1) % A;
    return (far[j * A + i] * (1 - f) + far[j * A + i2] * f) * (1 - g) + (far[(j + 1) * A + i] * (1 - f) + far[(j + 1) * A + i2] * f) * g;
  };
  return {
    mid, lo, hi, size, exact: (q) => exact(q.x, q.y, q.z),
    // Way to the surface, below zero inside. n takes the direction out of it.
    away(q, n) {
      if (n) { const e = 0.0015; n.set(near(q.x + e, q.y, q.z) - near(q.x - e, q.y, q.z), near(q.x, q.y + e, q.z) - near(q.x, q.y - e, q.z), near(q.x, q.y, q.z + e) - near(q.x, q.y, q.z - e)).normalize(); }
      return near(q.x, q.y, q.z);
    },
    // Pushes a point out of it, straight from the middle.
    push(q, gap, k) {
      if (!far) around();
      const x = q.x - mid.x, y = q.y - mid.y, z = q.z - mid.z, r = hypot(x, y, z) || 1e-6, d = radius(x, y, z, r) + gap - r;
      if (d <= 0) return false;
      q.x += (x / r) * d * k; q.y += (y / r) * d * k; q.z += (z / r) * d * k;
      return true;
    },
  };
}
