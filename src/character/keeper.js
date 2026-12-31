// A length of bent brass wire closing the scarf. The pointed arm passes
// back through two folds and into the little crimp at the other end.
// Keep its surfaces in the existing skinned mesh. Distances in mm.
import { CatmullRomCurve3, Vector3 } from "three";

const { sin, cos, PI, max, min, abs } = Math;
const V = (...v) => new Vector3(...v);

// Read through the final cloth triangles at the fold, interpolating their
// two bone weights. A pin on the knot should not turn with his jaw.
function patch(scarf) {
  const { geometry: g, skeleton } = scarf;
  const { position: p, skinIndex: id, skinWeight: w } = g.attributes;
  const neck = skeleton.bones.findIndex(b => b.name === "neck");
  const chest = skeleton.bones.findIndex(b => b.name === "chest");
  const vertex = i => {
    let weight = 0;
    for (let k = 0; k < 4; k++) if (id.getComponent(i, k) === neck) weight += w.getComponent(i, k);
    return [p.getX(i) * 1000, p.getY(i) * 1000, p.getZ(i) * 1000, weight];
  };
  const tris = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const k = g.index.getX(i);
    if (p.getX(k) < -.003 || p.getX(k) > .013 || p.getZ(k) > .002 ||
        p.getY(k) < .144 || p.getY(k) > .158) continue;
    const v = vertex(k), a = vertex(g.index.getX(i + 1)), b = vertex(g.index.getX(i + 2));
    for (let j = 0; j < 4; j++) { a[j] -= v[j]; b[j] -= v[j]; }
    const det = a[0] * b[1] - a[1] * b[0];
    if (abs(det) > .00001) tris.push({ v, a, b, det });
  }
  function sample(x, y) {
    let z = 8, neckWeight = 0;
    for (const { v, a, b, det } of tris) {
      const u = ((x - v[0]) * b[1] - (y - v[1]) * b[0]) / det;
      const t = ((y - v[1]) * a[0] - (x - v[0]) * a[1]) / det;
      if (u < 0 || t < 0 || u + t > 1) continue;
      const depth = v[2] + a[2] * u + b[2] * t;
      if (depth < z) {
        z = depth;
        neckWeight = v[3] + a[3] * u + b[3] * t;
      }
    }
    if (z === 8) throw Error("Scarf fastener outside the front fold");
    return { z, neckWeight };
  }
  return { chest, neck, sample };
}

export function keeper(scarf, atlas) {
  const g = scarf.geometry, { chest, neck, sample } = patch(scarf);
  const pieces = [], indices = Array.from(g.index.array);
  const start = g.attributes.position.count;
  const U = V(), N = V(), T = V(), P = V(), B = V();
  function tube(path, n, section, shade = 1) {
    const m = 8;
    const line = new CatmullRomCurve3(path.map(a => V(...a)), false, "catmullrom", .47);
    const base = start + pieces.length;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      line.getPoint(t, P);
      line.getTangent(t, T);
      if (!i) U.set(0, .15, 1);
      N.crossVectors(T, U).normalize();
      U.crossVectors(N, T).normalize();
      const [r, h, value] = section(t);
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * 2 * PI;
        B.copy(P).addScaledVector(U, r * cos(a)).addScaledVector(N, h * sin(a));
        const x = 5.09 + .973 * B.x + .23 * B.y, y = 151.11 + .973 * B.y - .23 * B.x;
        const point = sample(x, y);
        const tone = shade * value * (.78 + .126 * cos(a) + .063 * sin(7 * t));
        pieces.push([x, y, point.z - B.z, point.neckWeight, tone, t, j / m]);
        if (j < m && i < n) {
          const k = base + (m + 1) * i + j, l = k + m + 1;
          indices.push(k, k + 1, l, l, k + 1, l + 1);
        }
      }
    }
  }
  const wire = t => [.137, .137, t < .11 ? .66 : 1];
  const spring = [];
  for (let i = 0; i < 16; i++) {
    const a = i * PI / 5;
    spring.push([-2.48 - .489 * sin(a), -.48 * cos(a), .211 + .019 * i]);
  }
  tube([[2.47, -.23, .311], [1.58, -.24, -.51], [-1.1, -.35, -.48],
    [-1.92, -.376, .17], ...spring, [-1.73, .56, .461], [0, .532, .49],
    [2.14, .402, .554], [2.66, .184, .34]], 51, wire);
  // Fold the cap back over the sharpened end.
  tube([[2.18, .411, .495], [2.46, .322, .566], [2.66, .04, .542],
    [2.57, -.214, .482], [2.23, -.29, .41], [1.88, -.289, .352]], 16, t => {
    const turn = min(1, t * 9, (1 - t) * 8);
    return [.156 * turn + .031, .327 * turn + .034, .88 + .14 * sin(t * 5 * PI)];
  });
  tube([[1.8, -.163, .568], [1.97, -.213, .661], [2.21, -.268, .65], [2.42, -.27, .592]], 5,
    t => [.043, .068, .74 + .41 * sin(t * PI)], 1.16);

  const count = start + pieces.length;
  const extended = new Set();
  for (const a of Object.values(g.attributes)) {
    const s = a.data ?? a;
    if (extended.has(s)) continue;
    extended.add(s);
    const array = new s.array.constructor(count * (s.stride ?? a.itemSize));
    array.set(s.array);
    s.array = array;
    s.count = count;
  }
  const { position, skinIndex, skinWeight, uv, color } = g.attributes;
  for (let i = 0; i < pieces.length; i++) {
    const [x, y, z, w, tone, u, v] = pieces[i], k = start + i;
    position.setXYZ(k, .001 * x, .001 * y, .001 * z);
    skinIndex.setXYZW(k, chest, neck, 0, 0);
    skinWeight.setXYZW(k, 1 - w, w, 0, 0);
    atlas(uv, k, 152.64 + 8.8 * u, 149.6 + 6.4 * v);
    color.setXYZ(k, .77 * tone, .76 * tone, .746 * tone);
  }
  g.setIndex(indices);
  g.computeVertexNormals();
}
