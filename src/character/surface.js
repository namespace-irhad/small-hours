// A closed strip round the sack and open rows down to its bottom seam.
// Keep the cut continuous for smooth normals. Make the UV split only on
// upload. All distances are metres. Sampling avoids allocating per stitch.
import { U, V } from "./pattern.js";

const N = U * V;
const { min, max, sqrt } = Math;
const corners = new Uint16Array(N * 8);
for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
  const k = 8 * (j * U + i);
  for (let d = 0; d < 2; d++) {
    const r = d ? 3 : 1;
    corners[k + 4 * d] = (j * U + (i + r) % U) * 3;
    corners[k + 4 * d + 1] = (j * U + (i + U - r) % U) * 3;
    corners[k + 4 * d + 2] = (min(V - 1, j + r) * U + i) * 3;
    corners[k + 4 * d + 3] = (max(0, j - r) * U + i) * 3;
  }
}

export function surface(layer, at) {
  const normal = new Float32Array(N * 3), shade = new Float32Array(N);
  const W = U + 1, wall = layer(W * V, "sack"), index = [];
  wall.m.userData.sack = true;
  for (let j = 0; j < V; j++) for (let i = 0; i <= U; i++) {
    const a = j * W + i;
    wall.uv.setXY(a, i / U, (j / (V - 1)) * (1022 / 1536));
    if (i < U && j < V - 1) index.push(a, a + 1, a + 1 + W, a, a + 1 + W, a + W);
  }
  wall.g.setIndex(index);

  function offset(k, w, p, n) {
    const idx = k * 3;
    p.x += at[idx] * w;
    p.y += at[idx + 1] * w;
    p.z += at[idx + 2] * w;
    n.x += normal[idx] * w;
    n.y += normal[idx + 1] * w;
    n.z += normal[idx + 2] * w;
    return shade[k] * w;
  }

  // Interpolate across the warp and weft. Return the same occlusion used
  // on the shell so a patch shares the folds of the cloth underneath.
  function on(u, v, out, p, n) {
    u = (u % U + U) % U;
    v = min(V - 1, max(0, v));
    const i = u | 0, j = min(V - 2, v | 0), s = u - i, t = v - j;
    const a = j * U + i, b = j * U + (i + 1) % U;
    p.set(0, 0, 0);
    n.set(0, 0, 0);
    const light = offset(a, (1 - s) * (1 - t), p, n)
      + offset(b, s * (1 - t), p, n) + offset(a + U, (1 - s) * t, p, n)
      + offset(b + U, s * t, p, n);
    p.addScaledVector(n.normalize(), out);
    return light;
  }

  function publish() {
    // The central chord across each pair of neighbours gives a smooth
    // frame without splitting a fold along the diagonal of a triangle.
    const dst = wall.p.array, ns = wall.n.array, cs = wall.c.array;
    for (let i = 0, j = 0, k = 0; i < N; i++, j += 8, k += 3) {
      const a = corners[j], b = corners[j + 1], c = corners[j + 2], d = corners[j + 3];
      const ux = at[a] - at[b], uy = at[a + 1] - at[b + 1], uz = at[a + 2] - at[b + 2];
      const vx = at[c] - at[d], vy = at[c + 1] - at[d + 1], vz = at[c + 2] - at[d + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      let area = nx * nx + ny * ny + nz * nz;
      // The last row is sewn flat. At either end of that seam the two
      // neighbours are the same point in every cloth cache. Carry the
      // normal down the warp. A zero normal poisons the HDR bloom mips.
      if (area < 1e-22) {
        const above = k - 3 * U;
        nx = above < 0 ? 0 : normal[above];
        ny = above < 0 ? 1 : normal[above + 1];
        nz = above < 0 ? 0 : normal[above + 2];
        area = 1;
      }
      const inv = 1 / sqrt(area);
      normal[k] = nx *= inv;
      normal[k + 1] = ny *= inv;
      normal[k + 2] = nz *= inv;
      // Two radii of local occlusion. Keep it on the cloth as it rolls.
      const px = at[k], py = at[k + 1], pz = at[k + 2];
      let h = 0;
      for (let f = 0; f < 8; f++) {
        const l = corners[j + f];
        const rise = (at[l] - px) * nx + (at[l + 1] - py) * ny + (at[l + 2] - pz) * nz;
        h += f < 4 ? rise : rise / 3;
      }
      const value = shade[i] = max(.43, min(1.18, 1 - 66 * h));
      const m = k + 3 * ((i / U) | 0);
      dst[m] = px; dst[m + 1] = py; dst[m + 2] = pz;
      ns[m] = nx; ns[m + 1] = ny; ns[m + 2] = nz;
      cs[m] = cs[m + 1] = cs[m + 2] = value;
    }
    for (let i = 0; i < 3 * W * V; i += 3 * W) {
      const j = i + 3 * U;
      for (let k = 0; k < 3; k++) {
        dst[j + k] = dst[i + k];
        ns[j + k] = ns[i + k];
        cs[j + k] = cs[i + k];
      }
    }
    wall.p.needsUpdate = wall.n.needsUpdate = wall.c.needsUpdate = true;
  }
  return { on, publish, normal, shade };
}
