// A quilted scrap stitched inside the bag. Its edge follows the hanging
// panel and its middle supports the packed objects. Nothing here selects or
// moves an item. Ring 0 is the centre, ring LAST meets the wall.
import { U, V, CUT, ease } from "./pattern.js";

const LAST = 12, { sin, cos, PI } = Math;

export function lining(part) {
  const bed = part((LAST + 1) * U, "lining"), index = [];
  const ridge = new Float32Array((LAST + 1) * U);
  const xs = new Float32Array(U), zs = new Float32Array(U);
  for (let i = 0; i < U; i++) {
    const a = 2 * PI * i / U - CUT;
    xs[i] = cos(a);
    zs[i] = sin(a);
    for (let j = 0; j <= LAST; j++) {
      const k = j * U + i, r = j / LAST;
      const next = j * U + (i + 1) % U;
      const wrinkle = sin(8 * a + 2 * r) * sin(4 * a - 5 * r) + .5 * sin(17 * a + 2 * r);
      const stain = sin(3 * a + 7 * r) * sin(5 * a + 3 * r);
      ridge[k] = wrinkle * .00155 * r * r;
      bed.uv.setXY(k, .25 + .192 * r * xs[i], .354 + .239 * r * zs[i]);
      const dark = .88 - .32 * r ** 3 + .11 * r * stain;
      bed.c.setXYZ(k, dark * .93, dark, dark * 1.06);
      if (j < LAST) {
        if (j) index.push(k, next, next + U);
        index.push(k, next + U, k + U);
      }
    }
  }
  bed.g.setIndex(index);
  return function update(at, frame) {
    bed.m.visible = !!frame && frame.spread > .025;
    if (!bed.m.visible) return;
    // Cut into the wall above the surface, even where the near edge sags.
    const row = Math.max(6, Math.min(23, Math.floor(28 - 300 * frame.bed)));
    const y = frame.centre.y + frame.bed, centre = frame.centre;
    for (let i = 0; i < U; i++) {
      const a = (row * U + i) * 3;
      for (let j = 0; j <= LAST; j++) {
        const r = j / LAST, k = i + j * U, curve = ease(r, .58, 1);
        const wide = r * (1 + .013 * curve);
        bed.p.setXYZ(k,
          centre.x + (at[a] - centre.x) * wide,
          y + (at[a + 1] - y) * curve + ridge[k],
          centre.z + (at[a + 2] - centre.z) * wide);
      }
    }
    bed.p.needsUpdate = true;
    bed.g.computeVertexNormals();
  };
}
