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

// During an inspection started on the move, a held key can carry the actor
// up to a wall. Anticipate it using the current velocity. Turn just enough
// to leave room for the loaded panel. The player's yaw is untouched.
export function clearance(state) {
  const list = [];
  let count = 0;
  const { min, max, acos } = Math;
  function find(p) {
    count = 0;
    if (!state.walls) return;
    for (const b of state.walls) {
      const a = b.min, h = b.max;
      if (b.active === false || h[1] <= p.y + .028 || a[1] > p.y + .11 ||
        a[0] >= p.x + .21 || h[0] <= p.x - .21 || a[2] >= p.z + .21 || h[2] <= p.z - .21) continue;
      const x = p.x - max(a[0], min(h[0], p.x));
      const z = p.z - max(a[2], min(h[2], p.z));
      const d = hypot(x, z);
      if (d < .0001 || d > .21) continue;
      const n = list[count++] ??= {};
      n.x = x / d;
      n.z = z / d;
      n.d = d;
    }
  }
  function follow(p, dt) {
    const x = state.at.x - p.x, z = state.at.z - p.z;
    const reach = max(.04, hypot(x, z) - .014);
    let change = 0;
    for (let i = 0; i < count; i++) {
      const n = list[i];
      const rate = n.x * p.vx + n.z * p.vz;
      if (!(rate < -.001)) continue;
      const d = max(.045, n.d + .44 * rate);
      if (d > reach + .059) continue;
      const face = atan2(-n.x, -n.z) - state.yaw;
      const offset = atan2(sin(face), cos(face));
      const half = acos(min(1, max(-1, (.059 - d) / reach)));
      const need = Math.sign(offset) * max(0, abs(offset) - half);
      if (abs(need) > abs(change)) change = need;
    }
    if (!change) return;
    const turn = min(3.7 * dt, max(-3.7 * dt, change));
    state.yaw += turn;
    state.at.x = p.x + cos(turn) * x + sin(turn) * z;
    state.at.z = p.z + cos(turn) * z - sin(turn) * x;
  }
  function slide(p, centre, radius) {
    for (let i = 0; i < count; i++) {
      const n = list[i];
      const air = n.d + (centre.x - p.x) * n.x + (centre.z - p.z) * n.z;
      if (air >= radius) continue;
      centre.x += n.x * (radius - air);
      centre.z += n.z * (radius - air);
    }
  }
  return { find, follow, slide };
}
