// Keep the original floor/headroom test and the same availability decision.
// An admissible place behind his heels is no use to a pair of planted feet.
// In that case check the nearest turn at which he can open it in front.
import { settler } from "../settle.js";

const { atan2, cos, sin, hypot, abs, PI } = Math;
const step = PI / 12;

export function reachCost(r, p) {
  const x = r.x - p.x + .092 * sin(r.yaw);
  const z = r.z - p.z + .092 * cos(r.yaw);
  return hypot(x, z, r.y - p.y);
}

export function space(solids) {
  const search = settler(solids);
  return (p, yaw, eye, loose) => {
    let best = search(p, yaw, eye, loose);
    if (!best || reachCost(best, p) <= .024) return best;
    const score = r => reachCost(r, p) + .013 * abs(atan2(sin(r.yaw - yaw), cos(r.yaw - yaw)));
    let cost = score(best);
    for (let j = 1; j <= 12; j++) {
      for (let k = -1; k <= 1; k += 2) {
        const r = search(p, yaw + k * j * step, eye, loose);
        if (r && score(r) < cost) {
          best = r;
          cost = score(r);
        }
      }
      if (reachCost(best, p) <= .012) break;
    }
    return best;
  };
}
