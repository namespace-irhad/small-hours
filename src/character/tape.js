// Each roll is a sweep along a measured path. A closed turn gets one
// normal per station from the panel to keep the seam stationary on its lip.
import { Vector3 } from "three";
import { U } from "./pattern.js";

const { sin, cos, abs, PI, max, min } = Math;
const V = () => new Vector3();
const tau = 2 * PI;
export const shuttle = (i, span) => .252 + .246 * abs((i / span) % 2 - 1);

export function tape(part, length, name, sides, tex, closed = false) {
  const m = sides + 1, last = length - 1;
  const roll = part(m * length, name), indices = [];
  const path = Array.from({ length }, V), radius = new Float32Array(length);
  const c = Float32Array.from({ length: m }, (_, i) => cos(i / sides * tau));
  const s = Float32Array.from({ length: m }, (_, i) => sin(i / sides * tau));
  const dir = V(), x = V(), y = V(), out = V();
  for (let i = 0; i < length; i++) for (let j = 0; j < m; j++) {
    const a = i * m + j;
    roll.uv.setXY(a, ...tex(i, j / sides));
    if (i !== last && j < sides) indices.push(a, a + 1, a + m + 1, a, a + m + 1, a + m);
  }
  roll.g.setIndex(indices);
  function sweep(guide) {
    const dst = roll.p.array, normal = roll.n.array;
    for (let i = 0; i < length; i++) {
      const centre = path[i], before = i ? i - 1 : closed ? last - 1 : 0;
      const after = i < last ? i + 1 : closed ? 1 : last;
      dir.subVectors(path[after], path[before]).normalize();
      if (closed) x.fromArray(guide, 3 * (i % last));
      else if (!i) x.copy(guide);
      x.addScaledVector(dir, -x.dot(dir));
      if (x.lengthSq() < .0001) {
        x.set(0, 1, 0);
        if (abs(dir.y) > .94) x.set(0, 0, 1);
        x.addScaledVector(dir, -x.dot(dir));
      }
      x.normalize();
      y.crossVectors(dir, x);
      const r = radius[i];
      for (let j = 0; j < m; j++) {
        const a = 3 * (i * m + j);
        out.copy(x).multiplyScalar(c[j]).addScaledVector(y, s[j]);
        normal[a] = out.x; normal[a + 1] = out.y; normal[a + 2] = out.z;
        dst[a] = centre.x + out.x * r;
        dst[a + 1] = centre.y + out.y * r;
        dst[a + 2] = centre.z + out.z * r;
      }
    }
    roll.p.needsUpdate = roll.n.needsUpdate = true;
  }
  return { path, radius, sweep, roll };
}

export function binding(part, at) {
  const lip = tape(part, U + 1, "hem", 10, (i, t) => [shuttle(i, 12), .835 + .162 * t], true);
  const shade = new Float32Array(U);
  for (let i = 0; i < U; i++) shade[i] = .94 + .075 * sin(i * 1.7) * sin(i * .61);
  function paint(open, radii, surface, floor) {
    const { path, radius, sweep, roll } = lip;
    const nc = roll.c.array;
    for (let i = 0; i <= U; i++) {
      const j = i % U, value = max(.46, .31 + .69 * surface.shade[j]);
      path[i].fromArray(at, j * 3);
      radius[i] = min(radii[j], max(.00027, path[i].y - floor - .00008));
      const light = value * shade[j] * (1.09 - .07 * open);
      for (let a = i * 33; a < (i + 1) * 33; a++) nc[a] = light;
    }
    roll.c.needsUpdate = true;
    sweep(surface.normal);
  }
  return paint;
}
