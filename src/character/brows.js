// Fit the eyebrows after the expression sculpt. The skin is sparse here.
// Follow the forehead triangles exactly rather than guessing a parabola
// through the two temples. All coordinates in bind millimetres.
import { Vector3 } from "three";
import { ease } from "./pattern.js";

const { abs, min, sin, exp } = Math;
const sq = x => x * x;

function forehead(g) {
  const { position: p, feature } = g.attributes;
  const faces = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2);
    if (feature.getX(a) > .5 || p.getZ(a) > .003) continue;
    const x = 1000 * p.getX(a), y = 1000 * p.getY(a);
    if (abs(x) > 8.4 || y < 171 || y > 177) continue;
    const ax = 1000 * p.getX(b) - x, ay = 1000 * p.getY(b) - y;
    const bx = 1000 * p.getX(c) - x, by = 1000 * p.getY(c) - y;
    const det = ax * by - ay * bx;
    if (abs(det) < 1e-7) continue;
    const z = 1000 * p.getZ(a), raise = feature.getW(a);
    faces.push({ x, y, z, raise, ax, ay, bx, by, det,
      az: 1000 * p.getZ(b) - z, bz: 1000 * p.getZ(c) - z,
      ar: feature.getW(b) - raise, br: feature.getW(c) - raise });
  }
  return function surface(x, y) {
    let z = 3, reach = 0;
    for (const t of faces) {
      const dx = x - t.x, dy = y - t.y;
      const v = (dx * t.by - dy * t.bx) / t.det;
      const w = (dy * t.ax - dx * t.ay) / t.det;
      if (v < -.00001 || w < -.00001 || v + w > 1.00001) continue;
      const d = t.z + v * t.az + w * t.bz;
      if (d >= z) continue;
      z = d;
      reach = t.raise + v * t.ar + w * t.br;
    }
    return [z, reach];
  };
}

// Short nested tufts over a raised bed. Break the right brow where the
// small scar crosses it. The split moves with the expression.
export function brows(geometry, lock, random, shade) {
  const surface = forehead(geometry);
  const point = (side, x, offset, depth) => {
    const y = 173.55 + .58 * sin((x - 1.8) * .79) + (side < 0 ? .24 : -.067)
      - .14 * ease(x, 4.2, 5.84) + offset;
    const [z] = surface(x * side, y);
    return new Vector3(x * side, y, z - depth);
  };
  for (const side of [-1, 1]) {
    const runs = side > 0 ? [[1.34, 4.14], [4.57, 6.06]] : [[1.39, 6.06]];
    for (const [start, end] of runs) {
      const n = Math.round(2 * (end - start));
      for (let lane = -1; lane <= 1; lane++) {
        const path = [];
        for (let i = 0; i <= n; i++) {
          const x = start + (end - start) * i / n;
          const w = 1 - ease(x, 3.46, 6.17), h = lane * (.014 + .111 * w);
          path.push(point(side, x, h + .017 * random(), .041 + .021 * w));
        }
        lock(path, start > 4 ? .087 : .148, .096, shade, 8, surface);
      }
      for (let i = 0; i < 12 * (end - start); i++) {
        const x = start - .027 + (i / 12) + random() * .055;
        const a = ease(x, 1.47, 2.34), fade = 1 - ease(x, 3.2, 6.04);
        const len = .2 + (.51 + .071 * random()) * a;
        const k = min(1, (end + .04 - x) / len);
        if (k < .1) continue;
        const y = (.071 * random() - .13) * fade;
        const top = .37 * (1 - .49 * a) * fade;
        const ridge = .114 + .042 * exp(-sq((x - 3) / 1.53));
        lock([point(side, x, y, .032),
          point(side, x + len * k * .36, y + .77 * top, ridge),
          point(side, x + len * k, y + top + .115 * random(), ridge * .86)],
        .046 + .011 * random(), .031, shade, 3, surface);
      }
    }
  }
}
