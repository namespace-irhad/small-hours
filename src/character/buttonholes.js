// Four quads of the wall become a turned, oversewn eyelet. All eight
// outside points are on existing vertices, even on a crumpled shoulder.
// The two hems share those points and meet again in the dark throat.
import { EXITS, U, V, NECK, ease } from "./pattern.js";
const { min, max, hypot } = Math;

// Radial cross-section from the outer face back to the lining. Measured
// radius and relief in mm, shade, inclination of the surface normal.
const rows = [
  [0, 0, 1, 0],
  [1.58, .055, .82, .44],
  [1.28, .27, 1.05, .38],
  [1.07, .31, 1.01, -.32],
  [.924, .09, .48, -.95],
  [.924, -.09, .47, -.95],
  [1.07, -.28, .94, -.32],
  [1.28, -.23, .96, .38],
  [1.58, -.051, .78, .44],
  [0, 0, 1, 0],
];
const spokes = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const D = spokes.length, size = D * rows.length;

export function buttonholes(part, at, { normal, shade }) {
  const eyes = part(EXITS.length * size, "eyes");
  const index = [], rays = [];
  for (const [hole, station] of EXITS.entries()) {
    const u = station % U, start = hole * size;
    for (const [i, [x, y]] of spokes.entries()) {
      const k = u + NECK * U, m = k + x + y * U;
      rays.push({ k, m, first: start + i });
      for (const [j, [r]] of rows.entries()) {
        const a = start + j * D + i, b = start + j * D + (i + 1) % D;
        // Same UVs as the panel at the outer edge. Retain the painted
        // buttonhole stitches as the cut stretches around the drawcord.
        const l = r / hypot(x, y);
        const px = r ? .00529 * x * l : x / U;
        const py = r ? y * l / 104 : y / (V - 1);
        eyes.uv.setXY(a, u / U + px, (NECK / (V - 1) + py) * (1022 / 1536));
        if (j + 1 < rows.length) index.push(a, b, b + D, a, b + D, a + D);
      }
    }
  }
  eyes.g.setIndex(index);

  function stitch(open) {
    const light = ease(open, .19, .77);
    for (const { k, m, first } of rays) {
      const a = 3 * k, b = 3 * m, x = at[a], y = at[a + 1], z = at[a + 2];
      const dx = at[b] - x, dy = at[b + 1] - y, dz = at[b + 2] - z;
      const length = max(.00002, hypot(dx, dy, dz));
      const scale = min(1, length / .00186);
      for (let j = 0, i = first; j < rows.length; j++, i += D) {
        const row = rows[j], edge = !row[0];
        const face = j < 5 ? 1 : -1;
        const fraction = edge ? 1 : row[0] * .001 * scale / length
          * (1 - (1 - light) * max(0, 1.78 - row[0]));
        const h = row[1] * .001 * scale;
        const nx = normal[a] + fraction * (normal[b] - normal[a]);
        const ny = normal[a + 1] + fraction * (normal[b + 1] - normal[a + 1]);
        const nz = normal[a + 2] + fraction * (normal[b + 2] - normal[a + 2]);
        // The inside of the turned hem faces the viewer. Give it
        // the same loss of light as the reverse of the surrounding cloth.
        const g = row[2] * (face === 1 ? 1 : .796) * (shade[k] + fraction * (shade[m] - shade[k]));
        const tilt = row[3] / length, axial = face * (j === 4 || j === 5 ? .23 : 1);
        const u = nx * axial + dx * tilt, v = ny * axial + dy * tilt, w = nz * axial + dz * tilt;
        const norm = hypot(u, v, w);
        if (norm > .0001) eyes.n.setXYZ(i, u / norm, v / norm, w / norm);
        else eyes.n.setXYZ(i, face * normal[a], face * normal[a+1], face * normal[a+2]);
        eyes.p.setXYZ(i, x + fraction * dx + h * nx, y + fraction * dy + h * ny, z + fraction * dz + h * nz);
        eyes.c.setXYZ(i, g, g, g);
      }
    }
    eyes.c.needsUpdate = true;
  }
  return stitch;
}
