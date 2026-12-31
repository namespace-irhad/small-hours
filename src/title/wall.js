// The hole he looks out of. It is broken into the finished models of kitchen and wall ways when they
// are loaded, so that neither file has to be made again. What stands round it comes from title.glb.
import { BufferAttribute, Vector3 } from "three";
import holes from "./hole.json";

// parts: which meshes, axes: the two the outline lies in, from/till: where along the third. A mesh takes part with the triangles that lie in there whole.
const board = [[0.605, 2.15], [0.846, 2.15], [0.846, 2.345], [0.605, 2.345]];
const CUTS = {
  kitchen: [{ parts: ["plaster", "shadow"], axes: [0, 1, 2], from: 1.86, till: 1.95, shape: holes.plaster }],
  walls: [
    { parts: ["earth", "plaster", "shadow"], axes: [0, 1, 2], from: 2.08, till: 2.15, shape: holes.wall },
    { parts: ["wood", "earth", "shadow"], axes: [0, 1, 2], from: 2.15, till: 2.196, shape: holes.lath },
    { parts: ["plaster"], axes: [0, 1, 2], from: 2.112, till: 2.23, shape: holes.lath },
    { parts: ["wood", "earth", "shadow"], axes: [0, 2, 1], from: 0.2442, till: 0.2755, shape: board },
    { parts: ["earth"], axes: [0, 2, 1], from: 0.262, till: 0.276, shape: [[0.2, 2.45], [1.13, 2.45], [1.13, 2.6], [0.2, 2.6]] }, // the edge of a ceiling that came out of the beam
  ],
};
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

function clip(mesh, { axes: [u, v, w], from, till, shape }) {
  const g = mesh.geometry, index = g.index, at = g.attributes.position, names = Object.keys(g.attributes), p = new Vector3(), fresh = [], place = [];
  mesh.updateMatrix();
  const area = shape.reduce((s, a, i) => { const b = shape[(i + 1) % shape.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0), poly = area > 0 ? shape : [...shape].reverse();
  const lo = [0, 1].map((k) => Math.min(...poly.map((q) => q[k]))), hi = [0, 1].map((k) => Math.max(...poly.map((q) => q[k])));
  const ix = index.array;
  for (let i = 0; i < index.count; i += 3) {
    const tri = [];
    let off = false;
    for (let k = 0; k < 3; k++) {
      p.fromBufferAttribute(at, ix[i + k]).applyMatrix4(mesh.matrix);
      const q = p.toArray();
      if (q[w] < from || q[w] > till) { off = true; break; }
      tri.push([q[u], q[v]]);
    }
    if (off || [0, 1].some((k) => Math.min(tri[0][k], tri[1][k], tri[2][k]) > hi[k] || Math.max(tri[0][k], tri[1][k], tri[2][k]) < lo[k])) continue;
    // Corner weights travel along. What lies outside an edge is kept, the rest goes on to the next edge.
    let rest = tri.map((q, k) => ({ q, m: [0, 1, 2].map((j) => +(j === k)) }));
    const kept = [];
    for (let e = 0; e < poly.length && rest.length > 2; e++) {
      const a = poly[e], b = poly[(e + 1) % poly.length], out = [], in_ = [];
      rest.forEach((s, k) => {
        const t = rest[(k + 1) % rest.length], x = side(a, b, s.q), y = side(a, b, t.q);
        (x >= 0 ? in_ : out).push(s);
        if (x >= 0 !== y >= 0) { const f = x / (x - y), c = { q: s.q.map((n, j) => n + (t.q[j] - n) * f), m: s.m.map((n, j) => n + (t.m[j] - n) * f) }; in_.push(c); out.push(c); }
      });
      if (out.length > 2) kept.push(out);
      rest = in_;
    }
    if (rest.length < 3) continue; // it only came near
    const old = [ix[i], ix[i + 1], ix[i + 2]];
    for (const l of kept) for (let k = 1; k + 1 < l.length; k++) fresh.push([old, l[0].m], [old, l[k].m], [old, l[k + 1].m]);
    ix[i + 1] = ix[i + 2] = ix[i];
  }
  if (!fresh.length) return;
  const count = at.count;
  for (const name of names) {
    const a = g.attributes[name], n = a.itemSize, big = new BufferAttribute(new a.array.constructor((count + fresh.length) * n), n, a.normalized);
    for (let i = 0; i < count; i++) for (let k = 0; k < n; k++) big.array[i * n + k] = a.isInterleavedBufferAttribute ? a.data.array[i * a.data.stride + a.offset + k] : a.array[i * n + k];
    fresh.forEach(([o, m], j) => { for (let k = 0; k < n; k++) big.setComponent(count + j, k, m[0] * a.getComponent(o[0], k) + m[1] * a.getComponent(o[1], k) + m[2] * a.getComponent(o[2], k)); });
    g.setAttribute(name, big);
  }
  const all = new Uint32Array(index.count + fresh.length);
  all.set(ix);
  fresh.forEach((_, j) => (all[index.count + j] = count + j));
  g.setIndex(new BufferAttribute(all, 1));
  for (const j of fresh.keys()) p.fromBufferAttribute(g.attributes.position, count + j).applyMatrix4(mesh.matrix), place.push(p.toArray());
  const box = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => f(...place.map((q) => q[k]))));
  mesh.userData.pieces?.push(index.count, fresh.length, ...box[0], ...box[1]);
}
export function breakWall(name, object) {
  for (const cut of CUTS[name] ?? []) for (const mesh of object.children) {
    if (mesh.geometry && cut.parts.includes((mesh.userData.name ?? mesh.name).split("-").at(-1).split(".")[0])) clip(mesh, cut);
  }
}
// The space of the hole for next/whole/src/house/see.js: what one room lets the eye see of the other.
export const HOLE = { name: "slit", rooms: ["walls", "kitchen"], x: [0.55, 0.86], z: [1.9, 2.4], low: 0.05, height: 0.43 };
