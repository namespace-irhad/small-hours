// His sack: six shapes of the same cloth, let fall in Blender (sack/model/cloth.py), and between them whatever is needed.
// What is put in pushes the cloth out. Patch, hem, cord and its two loose ends go wherever the cloth goes.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import shapes from "../assets/sack/shapes.bin.gz";
import color from "../assets/sack/sack-color.webp";
import relief from "../assets/sack/sack-normal.webp";
import { U, V, NECK, fitRows, spreadPattern } from "./character/pattern.js";
import { pinch } from "./character/rim.js";
import { lining } from "./character/lining.js";
import { inflate, loadAll } from "./render/load.js";
export { U, V, NECK };
export const TALL = 0.082;
const spread = spreadPattern();
const N = U * V, { sin, cos, min, max, PI, hypot } = Math, TOP = 2 / 3; // the cloth fills the upper two thirds of the picture
let all;
async function load() {
  const maps = await loadAll([color, relief], false), [c, n] = maps;
  for (const m of maps) {
    m.anisotropy = 8;
    m.wrapS = RepeatWrapping;
  }
  c.colorSpace = SRGBColorSpace;
  const cloth = new MeshStandardMaterial({ map: c, normalMap: n, roughness: 0.96, metalness: 0, side: DoubleSide, vertexColors: true }); cloth.color.setScalar(1.46);
  cloth.normalScale.set(0.9, -0.9);
  cloth.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb = pow(diffuseColor.rgb, vec3(.86)); // its darkest places are not black
      if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.84, .79, .74);`)
      // Where it is greasy it shines a little.
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness - .22 * (1. - smoothstep(.035, .22, dot(diffuseColor.rgb, vec3(.33))));")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vec3(1.05, 1.38, 1.8);");
  };
  cloth.customProgramCacheKey = () => "sack";
  const raw = new Int16Array(await inflate(shapes));
  return { cloth, six: [0, 1, 2, 3, 4, 5].map((k) => Float32Array.from(raw.subarray(k * N * 3, (k + 1) * N * 3), (x) => x / 200000)) };
}
export async function makeSack() {
  const { cloth: source, six } = await (all ??= load()), object = new Group(), at = new Float32Array(N * 3), normal = new Float32Array(N * 3), even = new Float32Array(N * 3), shade = new Float32Array(N), W = U + 1;
  // House lights and near-field bounce belong to this actor. Only immutable
  // geometry sources and the two textures are safe to share with a peer.
  const cloth = source.clone(), rows = new Float32Array(V * 2);
  cloth.onBeforeCompile = source.onBeforeCompile;
  cloth.customProgramCacheKey = source.customProgramCacheKey;
  const part = (count, name) => {
    const g = new BufferGeometry(), a = (n) => new BufferAttribute(new Float32Array(count * n), n).setUsage(DynamicDrawUsage), p = a(3), n = a(3), c = a(3), uv = a(2); c.array.fill(1);
    g.setAttribute("position", p); g.setAttribute("normal", n); g.setAttribute("color", c); g.setAttribute("uv", uv); const m = new Mesh(g, cloth); m.name = name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.moves = true; object.add(m); return { g, p, n, c, uv, m };
  };
  const down = (v) => v; // the hem is the first row of the picture
  // ---- the cloth
  const S = part(W * V, "sack"); S.m.userData.sack = true;
  { const index = []; for (let j = 0; j < V; j++) for (let i = 0; i <= U; i++) S.uv.setXY(j * W + i, i / U, down((j + 0.0) / (V - 1) * TOP * 0.998));
    for (let j = 0; j < V - 1; j++) for (let i = 0; i < U; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; index.push(a, b, d, a, d, c); } S.g.setIndex(index); }
  // Places on the cloth between its points: u round, v down, both in points. out: how far off it.
  const p0 = new Vector3(), n0 = new Vector3();
  const on = (u, v, out, P, Q) => { u = ((u % U) + U) % U; v = min(V - 1.001, max(0, v)); const i = u | 0, j = v | 0, f = u - i, g = v - j, i2 = (i + 1) % U, k = [(j * U + i) * 3, (j * U + i2) * 3, ((j + 1) * U + i) * 3, ((j + 1) * U + i2) * 3], w = [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g]; P.set(0, 0, 0); Q.set(0, 0, 0); for (let q = 0; q < 4; q++) (P.x += at[k[q]] * w[q]), (P.y += at[k[q] + 1] * w[q]), (P.z += at[k[q] + 2] * w[q]), (Q.x += normal[k[q]] * w[q]), (Q.y += normal[k[q] + 1] * w[q]), (Q.z += normal[k[q] + 2] * w[q]); Q.normalize(); P.addScaledVector(Q, out); return shade[j * U + i]; };
  // ---- the patch, a little crooked, thick at its edges
  const PW = 16, PH = 13, patch = part((PW + 1) * (PH + 1), "patch"), spots = [];
  { const index = [], [u0, v0, w, h, a] = [23, 21, 18.5, 13.8, 0.09]; for (let j = 0; j <= PH; j++) for (let i = 0; i <= PW; i++) { const s = i / PW - 0.5, t = j / PH - 0.5, edge = min(0.5 - Math.abs(s), 0.5 - Math.abs(t)) * 2; spots.push([u0 + (s * cos(a) * w - t * sin(a) * h) * (1 + 0.03 * sin(9 * t)), v0 + (s * sin(a) * w * 0.8 + t * cos(a) * h) * (1 + 0.04 * sin(7 * s + 1)), edge < 0.01 ? 0.0001 : 0.0009]); patch.uv.setXY(j * (PW + 1) + i, (i / PW) * 0.25, down(TOP + (j / PH) / 3)); if (i < PW && j < PH) { const q = j * (PW + 1) + i; index.push(q, q + 1, q + PW + 2, q, q + PW + 2, q + PW + 1); } } patch.g.setIndex(index); }
  // ---- round things: the hem, the cord through its holes, its loose ends, and what goes over his shoulder
  const SIDES = 7, d = new Vector3(), a1 = new Vector3(), a2 = new Vector3(), q = new Vector3(), v = new Vector3();
  const tube = (count, name, uv) => {
    const T = part(count * (SIDES + 1), name), index = [], K = SIDES + 1; for (let a = 0; a < count; a++) for (let s = 0; s <= SIDES; s++) { T.uv.setXY(a * K + s, ...uv(a, s / SIDES)); if (a < count - 1 && s < SIDES) { const k = a * K + s; index.push(k, k + 1, k + K + 1, k, k + K + 1, k + K); } } T.g.setIndex(index);
    T.lay = (points, r, flat = 0) => { points.forEach((c, i) => {
      d.subVectors(points[min(points.length - 1, i + 1)], points[max(0, i - 1)]).normalize(); if (i === 0) a1.set(0.31, 0.9, 0.2).cross(d).normalize(); else a1.addScaledVector(d, -a1.dot(d)).normalize(); a2.crossVectors(d, a1);
      const thick = typeof r === "function" ? r(i) : r; for (let s = 0; s <= SIDES; s++) { const w = (s / SIDES) * 2 * PI, k = i * K + s; q.copy(a1).multiplyScalar(cos(w)).addScaledVector(a2, sin(w)); T.n.setXYZ(k, q.x, q.y, q.z); T.p.setXYZ(k, c.x + q.x * thick, c.y + q.y * thick, c.z + q.z * thick); } }); T.p.needsUpdate = T.n.needsUpdate = true; };
    T.points = Array.from({ length: count }, () => new Vector3()); return T;
  };
  const rope = (n) => (a, s) => [0.251 + 0.248 * Math.abs(((a / n) % 2) - 1), down(TOP + 0.004 + s * 0.158)]; // n points for the picture, then back
  const RN = 112, L = 30, E = 9, hem = tube(U + 1, "hem", (a, s) => [a / U, down(0.012 + 0.03 * s)]), cord = tube(RN + 1, "cord", rope(9)), strap = tube(L, "strap", rope(3));
  const ends = [0, 1].map((k) => Object.assign(tube(E, "end", rope(4)), { was: null, step: [0.0036, 0.0029][k], u: [40, 44][k] }));
  const bed = lining(part), radii = new Float32Array(U);
  for (const T of [hem, cord, strap, ...ends]) {
    for (let i = 0; i < T.c.count; i++) {
      const g = 1 + .09 * sin((i >> 3) * 2.7);
      if (T === hem) T.c.setXYZ(i, 1.25 * g, 1.09 * g, .82 * g);
      else if (T === strap) T.c.setXYZ(i, .62 * g, .43 * g, .34 * g);
      else T.c.setXYZ(i, 1.28 * g, .55 * g, .26 * g);
    }
  }
  const restStrap = [[.027, .007, .060], [.056, .003, .062], [.063, .019, .040], [.047, .052, .032]];

  return {
    object,
    // open, full 0..1. at: middle of the mouth, yaw. inside: { shape, toWorld, toShape, k } or null. strap: points in the world (null: at his neck), from
    // his shoulder to the neck. grow: how much larger. wide, deep: pulled out. lay: turned to a side. lean: it swings, a slope in the world.
    // lies 0..1: on the ground by itself.
    update({ open, full, at: o, yaw, lean = null, floor, inside, strap: over, grow = 1, wide = 0, deep = 0, lay = null, lies = 0, dt = 1 / 60, inspection: frame = null, load = 0 }) {
      const w = [(1 - open) * (1 - full) * (1 - lies), open * (1 - full) * (1 - lies), (1 - open) * full * (1 - lies), open * full * (1 - lies), lies * (1 - full), lies * full], c = cos(yaw), s = sin(yaw);
      fitRows(rows, open, grow, wide, deep, lies);
      const spreadBy = frame?.spread ?? 0;
      const lift = frame?.lift ?? 0;
      const base = frame ? floor + (frame.centre.y - floor) * lift : floor;
      for (let i = 0; i < N; i++) {
        let x = 0, y = 0, z = 0; const i3 = i * 3;
        for (let k = 0; k < 6; k++) if (w[k] > 0.0005) (x += six[k][i3] * w[k]), (y += six[k][i3 + 1] * w[k]), (z += six[k][i3 + 2] * w[k]);
        const pair = 2 * Math.floor(i / U);
        x *= rows[pair];
        z *= rows[pair];
        y *= rows[pair + 1];
        // Let the load hang below the tie, never through the ground.
        y += min(0, y) * .045 * load * (1 - lies);
        v.set(c * x + s * z, y, c * z - s * x); if (lay) v.applyQuaternion(lay);
        if (lean) { const far = max(0, -v.y); v.x += far * lean.x; v.z += far * lean.z; v.y += far * 0.5 * (lean.x * lean.x + lean.z * lean.z); }
        v.add(o);
        if (frame) {
          const { anchor, centre, c, s } = frame;
          const u = spread[i3], h = spread[i3 + 1], w = spread[i3 + 2];
          v.x += (anchor.x - o.x) * lift;
          v.y += (anchor.y - o.y) * lift;
          v.z += (anchor.z - o.z) * lift;
          v.x += (centre.x + c * u + s * w - v.x) * spreadBy;
          v.y += (centre.y + h * (1 - frame.drop / .086) - v.y) * spreadBy;
          v.z += (centre.z + c * w - s * u - v.z) * spreadBy;
        }
        if (inside && spreadBy < 1) {
          v.applyMatrix4(inside.toShape);
          inside.shape.push(v, .0014, inside.k * (1 - spreadBy));
          v.applyMatrix4(inside.toWorld);
        }
        if (v.y < base + .001) v.y = max(base + .00025, base + .001 + .015 * (v.y - base - .001));
        at[i3] = v.x; at[i3 + 1] = v.y; at[i3 + 2] = v.z;
      }
      open += (1 - open) * spreadBy;
      for (let i = 0; i < U; i++) radii[i] = .00121 + .00072 * open + .00008 * sin(i * 1.7) * sin(i * .61);
      if (frame) {
        pinch(at, frame, "L", radii);
        pinch(at, frame, "R", radii);
      }
      bed(at, frame);
      normal.fill(0);
      for (let j = 0; j < V - 1; j++) for (let i = 0; i < U; i++) {
        const i2 = (i + 1) % U, A = (j * U + i) * 3, B = (j * U + i2) * 3, C = ((j + 1) * U + i2) * 3, D = ((j + 1) * U + i) * 3, ux = at[C] - at[A], uy = at[C + 1] - at[A + 1], uz = at[C + 2] - at[A + 2], vx = at[D] - at[B], vy = at[D + 1] - at[B + 1], vz = at[D + 2] - at[B + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        normal[A] += nx; normal[A + 1] += ny; normal[A + 2] += nz; normal[B] += nx; normal[B + 1] += ny; normal[B + 2] += nz; normal[C] += nx; normal[C + 1] += ny; normal[C + 2] += nz; normal[D] += nx; normal[D + 1] += ny; normal[D + 2] += nz;
      }
      even.set(normal); for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const k = (j * U + i) * 3, e = (j * U + (i + 1) % U) * 3, w2 = (j * U + (i + U - 1) % U) * 3, n = (max(0, j - 1) * U + i) * 3, s2 = (min(V - 1, j + 1) * U + i) * 3; for (let r = 0; r < 3; r++) normal[k + r] = even[k + r] * 0.5 + 0.125 * (even[e + r] + even[w2 + r] + even[n + r] + even[s2 + r]); }
      for (let i = 0; i < N; i++) { const k = i * 3, l = hypot(normal[k], normal[k + 1], normal[k + 2]) || 1; normal[k] /= l; normal[k + 1] /= l; normal[k + 2] /= l; }
      // Deep in a fold it is dark, and down in the open sack.
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const k = (j * U + i) * 3; let h = 0; for (const [r, m] of [[1, 0.5], [3, 0.5]]) for (const g of [(j * U + (i + r) % U) * 3, (j * U + (i + U - r) % U) * 3, (max(0, j - r) * U + i) * 3, (min(V - 1, j + r) * U + i) * 3]) h += m * ((at[g] - at[k]) * normal[k] + (at[g + 1] - at[k + 1]) * normal[k + 1] + (at[g + 2] - at[k + 2]) * normal[k + 2]) / r; shade[j * U + i] = max(0.5, min(1.15, 1 - h * 140)); }
      for (let j = 0; j < V; j++) for (let i = 0; i <= U; i++) {
        const k = (j * U + (i % U)) * 3, m = j * W + i, g = shade[j * U + (i % U)];
        S.p.setXYZ(m, at[k], at[k + 1], at[k + 2]);
        S.n.setXYZ(m, normal[k], normal[k + 1], normal[k + 2]);
        // Indigo facing, a narrow madder stripe and a rubbed, flax edge.
        if (j <= 3) S.c.setXYZ(m, .32 * g, .59 * g, .88 * g);
        else if (j === 4) S.c.setXYZ(m, 1.45 * g, .47 * g, .24 * g);
        else S.c.setXYZ(m, g, g, g);
      }
      S.p.needsUpdate = S.n.needsUpdate = S.c.needsUpdate = true;
      spots.forEach(([u, t, out], i) => { const g = on(u, t, out, p0, n0); patch.p.setXYZ(i, p0.x, p0.y, p0.z); patch.n.setXYZ(i, n0.x, n0.y, n0.z); patch.c.setXYZ(i, g, g, g); }); patch.p.needsUpdate = patch.n.needsUpdate = patch.c.needsUpdate = true;
      for (let i = 0; i <= U; i++) hem.points[i].fromArray(at, (i % U) * 3); hem.lay(hem.points, (i) => radii[i % U]);
      // Through its holes, in and out; drawn tight it lies in a ring round the folds.
      for (let i = 0; i <= RN; i++) { const u = (i / RN) * U, r = 0.0013 * (1 - open) + open * 0.0011 * (sin((i / RN) * 14 * PI) > 0 ? 1 : -1) * min(1, Math.abs(sin((i / RN) * 14 * PI)) * 2.5); on(u, NECK, r, cord.points[i], n0); }
      const tie = min(1, max(0, 1 - open * 1.8));
      if (tie > 0) { // drawn tight it goes twice round the gathered neck and bites into it
        const m = p0.set(0, 0, 0), ax = a1.set(0, 0, 0), e1 = a2, e2 = new Vector3(); for (let i = 0; i < U; i++) { const k = (NECK * U + i) * 3, k2 = ((NECK + 6) * U + i) * 3; m.x += at[k] / U; m.y += at[k + 1] / U; m.z += at[k + 2] / U; ax.x += at[k] - at[k2]; ax.y += at[k + 1] - at[k2 + 1]; ax.z += at[k + 2] - at[k2 + 2]; }
        ax.normalize(); e1.set(at[NECK * U * 3], at[NECK * U * 3 + 1], at[NECK * U * 3 + 2]).sub(m); e1.addScaledVector(ax, -e1.dot(ax)).normalize(); e2.crossVectors(e1, ax);
        const far = []; for (let k = 0; k < 28; k++) { const a = k / 28 * 2 * PI, x = e1.x * cos(a) + e2.x * sin(a), y = e1.y * cos(a) + e2.y * sin(a), z = e1.z * cos(a) + e2.z * sin(a); let r = 0; for (let i = 0; i < 3 * U; i++) { const q3 = ((NECK - 1) * U + i) * 3; r = max(r, (at[q3] - m.x) * x + (at[q3 + 1] - m.y) * y + (at[q3 + 2] - m.z) * z); } far.push(r * 0.96 + 0.0007); }
        for (let i = 0; i <= RN; i++) { const t = i / RN * 2, a = (t % 1) * 28, k = a | 0, f = a - k, r = far[k % 28] * (1 - f) + far[(k + 1) % 28] * f, b = t * 2 * PI; q.copy(m).addScaledVector(e1, cos(b) * r).addScaledVector(e2, sin(b) * r).addScaledVector(ax, (t - 1) * 0.0021 + 0.0005 * sin(b * 1.5)); cord.points[i].lerp(q, tie); }
      }
      cord.lay(cord.points, 0.00088);
      for (const e of ends) { // two ends with a knot, they hang and swing
        on(e.u, NECK, 0.0018, p0, n0); if (!e.was || e.was[0].distanceTo(p0) > 0.08) { e.points.forEach((x, i) => x.copy(p0).addScaledVector(n0, min(i, 2) * 0.001).setY(p0.y - i * e.step * 0.9)); e.was = e.points.map((x) => x.clone()); }
        for (let i = 1; i < E; i++) { const x = e.points[i], b = e.was[i]; q.copy(x); x.addScaledVector(d.subVectors(x, b).clampLength(0, 0.01), 0.93); x.y -= 9.8 * dt * dt * 0.6; b.copy(q); }
        e.was[0].copy(e.points[0].copy(p0)); for (let r = 0; r < 5; r++) for (let i = 1; i < E; i++) { d.subVectors(e.points[i], e.points[i - 1]); const l = d.length() || 1e-6; if (i === 1) e.points[1].copy(p0).addScaledVector(d, e.step / l); else { const f = (l - e.step) / l / 2; e.points[i].addScaledVector(d, -f); e.points[i - 1].addScaledVector(d, f); } }
        for (let i = 1; i < E; i++) { const x = e.points[i]; on(e.u, NECK + i * e.step / 0.0024, 0.0016, p0, n0); const gone = d.subVectors(x, p0).dot(n0); if (gone < 0) x.addScaledVector(n0, -gone); if (x.y < floor + 0.001) x.y = floor + 0.001; }
        e.lay(e.points, (i) => (i === E - 2 ? 0.0021 : i === E - 1 ? 0.0012 : 0.00095));
      }
      over = over.map((x, i) => { if (x) return x; const y = new Vector3(); on(i ? 35 : 80, NECK, 0.0012, y, n0); return y; }); // null: tied to the neck
      if (frame) {
        const { centre, s, c } = frame;
        for (let i = 0; i < restStrap.length; i++) {
          const [x, y, z] = restStrap[i];
          over[i].lerp(v.set(c * x + s * z, y, c * z - s * x).add(centre), lift);
        }
      }
      for (let i = 0; i < L; i++) { const t = (i / (L - 1)) * (over.length - 1), k = min(over.length - 2, t | 0), f = t - k, A = over[max(0, k - 1)], B = over[k], C = over[k + 1], D = over[min(over.length - 1, k + 2)]; for (const e of ["x", "y", "z"]) strap.points[i][e] = 0.5 * (2 * B[e] + (C[e] - A[e]) * f + (2 * A[e] - 5 * B[e] + 4 * C[e] - D[e]) * f * f + (3 * B[e] - A[e] - 3 * C[e] + D[e]) * f * f * f); }
      strap.lay(strap.points, 0.0011);
    },
    // The exact centreline under a closed hand. Keep the wider hem sample
    // below for reaching towards the knot and handling other objects.
    binding(i, out) { return out.fromArray(at, 3 * i); },
    // A point of the hem: a turns round it as it was cut.
    hem(a, out) { const x = (((-a / (2 * PI)) % 1) + 1) * U, i = x | 0, f = x - i; out.set(0, 0, 0); for (const [d, w] of [[-3, 1 - f], [-2, f], [0, 1 - f], [1, f], [3, 1 - f], [4, f]]) { const k = ((i + d + U) % U) * 3; out.x += at[k] * w / 3; out.y += at[k + 1] * w / 3; out.z += at[k + 2] * w / 3; } return out; },
  };
}
