// Small additions to a skinned garment. Keep them in the existing draw,
// including its motion vectors and skin palette. Distances in mm.
const { sin, cos, PI } = Math;

// A narrow belt below the old cord, doubled at the seam. The two turns of
// rope still come forward at the knot and both original loops remain free.
export function band(mesh, atlas) {
  const g = mesh.geometry;
  const rim = [[-4.57, -.16, .63], [-4.53, .27, .87], [-4.24, .59, 1.06],
    [-3.65, .52, .96], [-3.13, .58, 1.11], [-2.62, .38, .93],
    [-1, .28, .66], [1.72, .33, .65], [3.86, .48, .94],
    [4.15, .57, 1.01], [4.31, .31, .94], [4.38, -.41, .69]];
  const n = 80, m = rim.length;
  const base = g.attributes.position.count, size = base + (n + 1) * m;
  const waist = mesh.skeleton.bones.findIndex(b => b.name === "waist");
  for (const attr of Object.values(g.attributes)) {
    const s = attr.data ?? attr;
    const array = new s.array.constructor(size * (s.stride ?? attr.itemSize));
    array.set(s.array);
    s.array = array;
    s.count = size;
  }
  const indices = Array.from(g.index.array);
  const { position, color, uv, skinIndex, skinWeight } = g.attributes;
  for (let i = 0; i <= n; i++) {
    const a = 2 * PI * (i / n - .5);
    const x = sin(a), z = -cos(a);
    for (const [j, [h, rise, shade]] of rim.entries()) {
      const k = base + i * m + j;
      const r = rise + .101 * sin(3 * a + .57 * h) + .105 * sin(9 * a);
      const y = 101.57 + h - .66 * sin(a + .6) + .25 * cos(2 * a);
      position.setXYZ(k, .001 * x * (18.33 + r), .001 * y, .001 * (5.09 + z * (13.42 + r)));
      skinIndex.setXYZW(k, waist, 0, 0, 0);
      skinWeight.setXYZW(k, 1, 0, 0, 0);
      atlas(uv, k, 58 + 109 * (i / n - .5), 154 + h);
      color.setXYZ(k, .54 * shade, .46 * shade, .41 * shade);
      if (i < n && j + 1 < m) indices.push(k, k + 1, k + 1 + m, k, k + 1 + m, k + m);
    }
  }
  g.setIndex(indices);
}
