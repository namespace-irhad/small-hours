// Where he can lay his sack open: a piece of free, level ground before him that he can reach without
// going through anything, with room above it for his head. Nothing of the page in here: tests use it too.
const { sin, cos, abs, min, max, hypot } = Math;
export const WIDE = 0.066, FRONT = 0.062, HEAD = { back: 0.074, side: 0, tall: 0.172 };
// Optional loose scenery in the current room. Keep it off the rules record.
export const aroundSack = new WeakMap();
const SPOTS = []; for (let a = 0; a <= 8; a++) for (let b = 0; b <= 6; b++) SPOTS.push([a, b]);
SPOTS.sort(([a, b], [c, d]) => (abs(c - 4) / 4) ** 2 + (abs(d - 3) / 3) ** 2 - (abs(a - 4) / 4) ** 2 - (abs(b - 3) / 3) ** 2);
export function settler(solids) {
  const list = solids.map(({ min: a, max: b }) => [a[0], a[1], a[2], b[0], b[1], b[2]]);
  const near = (x, z, r) => list.filter((b) => b[3] > x - r && b[0] < x + r && b[5] > z - r && b[2] < z + r);
  const inside = (l, x, y, z, r = 0) => l.some((b) => x > b[0] - r && x < b[3] + r && y > b[1] - r && y < b[4] + r && z > b[2] - r && z < b[5] + r);
  const top = (l, x, y, z) => l.reduce((t, b) => (x > b[0] && x < b[3] && z > b[2] && z < b[5] && b[4] < y + 0.015 ? max(t, b[4]) : t), 0);
  const free = (l, a, b, r) => { const n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.012) || 1; for (let i = 1; i <= n; i++) { const t = i / n; if (inside(l, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r)) return false; } return true; };
  // Whether it stands there on level ground, his head has room and he gets there. The cloth may touch a wall.
  function look(l, p, eye, x, z, w) {
    const y = top(l, x, p.y + 0.02, z); if (y < p.y - 0.12) return null; // a step down is all right, from his plank or his bed
    const rx = cos(w), rz = -sin(w), ax = -sin(w), az = -cos(w);
    // The corners first: most places fail there.
    for (const [a, b] of SPOTS) {
      const u = (a / 4 - 1) * WIDE, v = (b / 3 - 1) * FRONT, sx = x + rx * u + ax * v, sz = z + rz * u + az * v;
      if (inside(l, sx, y + 0.045, sz) || inside(l, sx, y + 0.09, sz) || abs(top(l, sx, y + 0.02, sz) - y) > 0.036) return null;
    }
    const hx = x - ax * HEAD.back, hz = z - az * HEAD.back; let roof = 0.4;
    for (const b of l) if (b[1] > y + 0.1 && b[3] > hx - 0.03 && b[0] < hx + 0.03 && b[5] > hz - 0.06 && b[2] < hz + 0.06) roof = min(roof, b[1] - y);
    if (roof < 0.155) return null;
    const h = min(HEAD.tall, roof - 0.015);
    if (inside(l, hx, y + h, hz, 0.018) || !free(l, [p.x, p.y + (y < p.y - 0.005 ? eye : min(eye, roof - 0.015)), p.z], [hx, y + h, hz], 0.012)) return null;
    return { x, y, z, yaw: w, roof };
  }
  // p: his feet, eye: how high his eyes are. The best place, or null: then it stays shut.
  // things: { x, z, r } that lie about loose: rather not on those.
  return function find(p, yaw, eye = 0.17, things = []) {
    const nearby = aroundSack.get(p)?.(p);
    if (nearby?.length) things = things.concat(nearby);
    const on = (r) => { const c = cos(r.yaw), s = sin(r.yaw); let k = 0; for (const t of things) { const dx = t.x - r.x, dz = t.z - r.z, u = dx * c - dz * s, v = -dx * s - dz * c; if (abs(u) < WIDE + t.r && abs(v) < FRONT + t.r) k += 0.3 + min(t.r, FRONT + t.r - abs(v), WIDE + t.r - abs(u)) * 6; } return k; };
    const l = near(p.x, p.z, 0.62).filter((b) => b[1] < p.y + 0.42 && b[4] > p.y - 0.25); let best = null;
    for (let i = 0; i < 24; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12), w = yaw + turn;
      for (const far of [0.1, 0.07, 0.04, 0, -0.04, -0.09, -0.15, -0.21]) for (const side of [0, 0.05, -0.05, 0.11, -0.11]) {
        const cost = abs(turn) * 0.5 + abs(far - 0.1) * 1.6 + abs(side) * 1.4; if (best && cost >= best.cost) continue;
        const r = look(l, p, eye, p.x - sin(w) * far + cos(w) * side, p.z - cos(w) * far - sin(w) * side, w); if (r && !(best && best.cost <= cost + (p.y - r.y) * 0.4 + on(r))) best = { ...r, cost: cost + (p.y - r.y) * 0.4 + on(r) };
      }
    }
    if (best && (!things.length || best.cost < 0.3)) return best;
    // It is narrow here. Square with the walls, within a step or two.
    for (let k = 0; k < 4; k++) {
      const w = k * Math.PI / 2, turn = abs(Math.atan2(sin(w - yaw), cos(w - yaw))) * 0.05;
      for (let a = -14; a <= 14; a++) for (let b = -14; b <= 14; b++) {
        const dx = a * 0.025, dz = b * 0.025, cost = turn + hypot(dx, dz); if (cost > 0.36 || (best && cost >= best.cost)) continue;
        const r = look(l, p, eye, p.x + dx, p.z + dz, w); if (r && !(best && best.cost <= cost + (p.y - r.y) * 0.4 + on(r))) best = { ...r, cost: cost + (p.y - r.y) * 0.4 + on(r) };
      }
    }
    return best;
  };
}
