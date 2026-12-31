// How the things lie in the sack: each is let fall where it comes to lie lowest, the big ones first.
// A grid of four millimetres over the mouth holds how high the heap is and what lies on top there.
import { Matrix4, Quaternion, Vector3 } from "three";
const { min, max, abs, hypot, sin, cos, floor, ceil, PI } = Math;
export const SMALL = 0.62, WIDE = 0.066; // so much smaller they lie in it, and so wide is it inside
const CELL = 0.004, N = 2 * ceil(WIDE / CELL) + 1, MID = (N - 1) / 2, UP = new Vector3(0, 1, 0), v = new Vector3(), mark = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => ((h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296); };
const FLOOR = Float32Array.from({ length: N * N }, (_, i) => { const r = hypot((i % N) - MID, floor(i / N) - MID) * CELL / WIDE; return r > 1.04 ? NaN : 0.002 + 0.012 * max(0, (r - 0.75) / 0.25) ** 1.5; });

export function createPile(food) {
  const shapes = new Map(), forms = new Map();
  function shape(name) {
    if (shapes.has(name)) return shapes.get(name);
    const o = food.get(name), p = o.position.clone(), r = o.quaternion.clone(), s = o.scale.clone(), parts = [];
    o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1); o.updateMatrixWorld(true);
    o.traverse((k) => { if (k.isMesh && k.geometry) parts.push([k.geometry, k.matrixWorld.clone()]); });
    o.position.copy(p); o.quaternion.copy(r); o.scale.copy(s);
    const at = [], tri = []; const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const [g, m] of parts) { const a = g.attributes.position, from = at.length / 3; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); at.push(v.x, v.y, v.z); [v.x, v.y, v.z].forEach((q, k) => ((lo[k] = min(lo[k], q)), (hi[k] = max(hi[k], q)))); } const n = g.index?.count ?? a.count; for (let i = 0; i < n; i++) tri.push(from + (g.index ? g.index.getX(i) : i)); }
    // What is tall does not stand in a sack, it falls over.
    let lay = null; if (hi[1] - lo[1] > 1.3 * max(hi[0] - lo[0], hi[2] - lo[2])) { lay = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), PI / 2); for (let i = 0; i < at.length; i += 3) { const y = at[i + 1]; (at[i + 1] = -at[i + 2]), (at[i + 2] = y); } [lo[1], hi[1], lo[2], hi[2]] = [-hi[2], -lo[2], lo[1], hi[1]]; }
    const size = hi.map((h, k) => h - lo[k]), out = { at: Float32Array.from(at), tri: Uint32Array.from(tri), lay, mid: lo.map((l, k) => (l + hi[k]) / 2), size, bulk: size[0] * size[1] * size[2] };
    shapes.set(name, out); return out;
  }
  // The thing in one position: from below and from above, on the grid.
  function form(name, yaw, tilt) {
    const key = name + yaw + "," + tilt; if (forms.has(key)) return forms.get(key);
    const s = shape(name), q = new Quaternion().setFromAxisAngle(UP, yaw), along = s.size[0] >= s.size[2] ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0); q.multiply(new Quaternion().setFromAxisAngle(along, tilt));
    const m = new Matrix4().makeRotationFromQuaternion(q), n = s.at.length / 3, P = new Float32Array(n * 3); let x0 = 9, x1 = -9, z0 = 9, z1 = -9;
    for (let i = 0; i < n; i++) { v.set(s.at[i * 3] - s.mid[0], s.at[i * 3 + 1] - s.mid[1], s.at[i * 3 + 2] - s.mid[2]).multiplyScalar(SMALL).applyMatrix4(m); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; x0 = min(x0, v.x); x1 = max(x1, v.x); z0 = min(z0, v.z); z1 = max(z1, v.z); }
    const a0 = floor(x0 / CELL), b0 = floor(z0 / CELL), w = ceil(x1 / CELL) - a0 + 1, h = ceil(z1 / CELL) - b0 + 1, low = new Float32Array(w * h).fill(9), high = new Float32Array(w * h).fill(-9);
    const hit = (x, y, z) => { const i = Math.round(x / CELL) - a0 + (Math.round(z / CELL) - b0) * w; if (y < low[i]) low[i] = y; if (y > high[i]) high[i] = y; };
    for (let i = 0; i < s.tri.length; i += 3) {
      const a = s.tri[i] * 3, b = s.tri[i + 1] * 3, c = s.tri[i + 2] * 3, far = max(abs(P[a] - P[b]), abs(P[a] - P[c]), abs(P[b] - P[c]), abs(P[a + 2] - P[b + 2]), abs(P[a + 2] - P[c + 2]), abs(P[b + 2] - P[c + 2])), k = max(1, ceil(far / CELL * 1.3));
      for (let u = 0; u <= k; u++) for (let t = 0; t <= k - u; t++) { const f = u / k, g = t / k, e = 1 - f - g; hit(P[a] * e + P[b] * f + P[c] * g, P[a + 1] * e + P[b + 1] * f + P[c + 1] * g, P[a + 2] * e + P[b + 2] * f + P[c + 2] * g); }
    }
    const cells = []; for (let i = 0; i < w * h; i++) if (low[i] < 9) cells.push((i % w) + a0, floor(i / w) + b0, low[i], high[i]);
    const out = { q, cells: Float32Array.from(cells) }; forms.set(key, out); return out;
  }
  let last = null, was = null;
  // names: what is in it. -> { list: [{ name, x, y, z, q }], high, top(x, z) -> name }
  return function pile(names) {
    const key = [...names].sort().join(); if (key === was) return last; was = key;
    const field = FLOOR.slice(), owner = new Int16Array(N * N).fill(-1), list = [];
    for (const name of [...names].sort((a, b) => shape(b).bulk - shape(a).bulk || (a < b ? -1 : 1))) {
      const r = mark(name), s = shape(name), long = max(s.size[0], s.size[2]) * SMALL, turn0 = r() * PI, big = s.bulk > 4e-4; let best = null;
      for (let t = 0; t < 6; t++) for (const tilt of big ? [0.05] : long > 1.7 * WIDE ? [0.15, 0.32, 0.5] : [0.06, 0.24, -0.3]) {
        const f = form(name, +(turn0 + t * PI / 3).toFixed(3), tilt), c = f.cells, reach = big ? 0.024 : WIDE;
        for (let i = -ceil(reach / CELL); i <= reach / CELL; i += 2) for (let j = -ceil(reach / CELL); j <= reach / CELL; j += 2) {
          if (hypot(i, j) * CELL > reach) continue; let y = -1, out = 0, high = 0, all = 0;
          for (let k = 0; k < c.length; k += 4) { const a = c[k] + i + MID, b = c[k + 1] + j + MID, h = a < 0 || b < 0 || a >= N || b >= N ? NaN : field[a + b * N]; all++; if (h !== h) { out++; continue; } if (h - c[k + 2] > y) y = h - c[k + 2]; if (c[k + 3] > high) high = c[k + 3]; }
          const cost = y + 0.7 * high + 0.35 * out / all + (out > all * (long > 1.7 * WIDE ? 0.3 : 0.12) ? 0.2 : 0) + hypot(i, j) * CELL * 0.12 + 0.002 * r(); if (!best || cost < best.cost) best = { cost, i, j, y, f };
        }
      }
      const { i, j, y, f } = best, n = list.length; let top = 0;
      for (let k = 0; k < f.cells.length; k += 4) { const a = f.cells[k] + i + MID, b = f.cells[k + 1] + j + MID; if (a < 0 || b < 0 || a >= N || b >= N) continue; const h = y + f.cells[k + 3] - 0.0015; top = max(top, h); if (field[a + b * N] < h) (field[a + b * N] = h), (owner[a + b * N] = n); }
      v.set(...s.mid).multiplyScalar(SMALL).applyQuaternion(f.q); list.push({ name, x: i * CELL - v.x, y: y - v.y, z: j * CELL - v.z, q: s.lay ? f.q.clone().multiply(s.lay) : f.q, top, mid: [i * CELL, j * CELL] });
    }
    return (last = {
      list, high: list.reduce((h, i) => max(h, i.top), 0),
      // What he would take hold of there, and how high it lies.
      at(x, z) {
        let best = null, near = 0.03;
        for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const o = owner[a + b * N]; if (o < 0) continue; const d = hypot((a - MID) * CELL - x, (b - MID) * CELL - z); if (d < near) (near = d), (best = { name: list[o].name, x: (a - MID) * CELL, z: (b - MID) * CELL, y: field[a + b * N] }); }
        return best;
      },
    });
  };
}
