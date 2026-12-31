// A quilted scrap sewn into the sack. Its hem is on the actual folds of the
// wall. The contents keep their own packing grid, independent of those folds.
import { U, V, CUT, ease } from "./pattern.js";

const LAST = 18, { sin, cos, PI, min, max, sqrt } = Math;
const tau = PI * 2;

export function lining(part) {
  const bed = part((LAST + 1) * U, "lining"), index = [];
  const ridge = new Float32Array(bed.p.count), occlusion = new Float32Array(bed.p.count);
  const along = new Float32Array(LAST + 1), fall = new Float32Array(LAST + 1);
  const hems = new Float32Array(U * 3);
  for (let i = 0; i < U; i++) {
    const a = tau * i / U - CUT;
    for (let j = 0; j <= LAST; j++) {
      const k = j * U + i, next = j * U + (i + 1) % U;
      // More of the quads belong to the gathering at the edge.
      const r = along[j] = 1 - (1 - j / LAST) ** 1.43;
      fall[j] = ease(r, .61, 1);
      const branch = a + .072 * sin(6 * r + a) * (1 - r);
      const wrinkle = sin(11 * branch + 2 * r) * sin(4 * a - 5 * r)
        + .51 * sin(21 * branch + 1.3 * r);
      const turn = .0011 * Math.exp(-(((r - .786) / .037) ** 2));
      ridge[k] = (wrinkle * .00208 * r * r + turn) * (1 - ease(r, .81, 1));
      bed.uv.setXY(k, .75 + .24 * r * cos(a), 5 / 6 + .155 * r * sin(a));
      occlusion[k] = 1.07 - .56 * r ** 4 + .085 * r * sin(3 * a + 7 * r) * sin(5 * a + 3 * r);
      const shade = occlusion[k];
      bed.c.setXYZ(k, shade, shade, shade);
      if (j < LAST) {
        if (j) index.push(k, next, next + U);
        index.push(k, next + U, k + U);
      }
    }
  }
  bed.g.setIndex(index);
  function sew(at, i, y, t) {
    const q = 3 * i;
    // Intersect a continuous strip of the wall with the eased support height.
    // Use a point on a lower fold while the neck is still drawn together.
    let row = 5;
    const stride = U * 3;
    while (row < V - 11 && at[q + stride * (row + 1) + 1] > y) row++;
    const p = q + stride * row, dy = at[p + 1] - at[p + stride + 1];
    const v = dy > 0 ? min(1, max(0, (at[p + 1] - y) / dy)) : 0;
    const u = 18 + (row + v - 18) * t, k = u | 0;
    const m = q + stride * k;
    for (let j = 0; j < 3; j++) hems[q + j] = at[m + j] + (at[m + j + stride] - at[m + j]) * (u - k);
  }

  return function update(at, frame) {
    const t = frame ? max(frame.spread, frame.cradle * frame.support) : 0;
    bed.m.visible = t > .015;
    if (!bed.m.visible) return;
    const { centre, contacts } = frame, y = centre.y + frame.bed;
    const transfer = ease(t, .07, .78);
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < U; i++) {
      sew(at, i, y + .0066 + .0017 * sin(4 * tau * i / U), transfer);
      mx += hems[3 * i];
      my += hems[3 * i + 1];
      mz += hems[3 * i + 2];
    }
    const cx = mx / U + (centre.x - mx / U) * transfer;
    const cy = my / U + (y - my / U) * transfer;
    const cz = mz / U + (centre.z - mz / U) * transfer;
    const loosen = 1 - .44 * (frame.filled || 0);
    const reveal = ease(t, .015, .32);
    // The existing packing grid starts 2 mm above the datum, or 1.24 mm
    // after the pack transform. Bring the quilting up to meet it. On the
    // unloaded cloth a shallow basin is visible under the loose lining.
    const seat = frame.support * .00382 - .0026;
    for (let i = 0; i < U; i++) {
      const dx = hems[3 * i] - cx, dy = hems[3 * i + 1] - cy, dz = hems[3 * i + 2] - cz;
      for (let j = 0; j <= LAST; j++) {
        const k = j * U + i, r = along[j], f = fall[j];
        const u = r * reveal;
        const x = cx + dx * u, z = cz + dz * u;
        let shade = 0;
        for (let h = 0; h < contacts.length; h++) {
          const c = contacts[h], a = x - c.x, b = z - c.z;
          const w = 1 - (a * a * c.xx + b * b * c.zz + 2 * a * b * c.xz);
          if (w > 0) shade = max(shade, c.weight * w * w);
        }
        const g = occlusion[k] * (1 - .68 * shade * transfer);
        const pad = (seat - shade * .00018) * (1 - f);
        bed.c.setXYZ(k, g, g, g);
        bed.p.setXYZ(k, x, cy + dy * f + (pad + ridge[k] * loosen) * transfer, z);
      }
    }
    bed.c.needsUpdate = bed.p.needsUpdate = true;
    bed.g.computeVertexNormals();
    // All centre points are coincident. Give the short triangle fan a
    // common normal to avoid a specular star under the lamp.
    const n = bed.n.array;
    let x = 0, h = 0, z = 0;
    for (let k = 0; k < 3 * U; k += 3) {
      x += n[k];
      h += n[k + 1];
      z += n[k + 2];
    }
    const m = 1 / (sqrt(x * x + h * h + z * z) || 1);
    for (let k = 0; k < 3 * U; k += 3) {
      n[k] = x * m; n[k + 1] = h * m; n[k + 2] = z * m;
    }
  };
}
