// Loose valuables must settle on an actual surface. A companion can pick
// through a torn lining where the other thief last had their feet down.
import { AREAS, BOXES, TABLE_THINGS, WALLS } from "../layout.js";
import { aroundSack } from "../settle.js";

const solids = [...BOXES, ...WALLS].map(({ min, max }) => [...min, ...max]);
const inside = (b, x, z, edge = 0) => x > b[0] - edge && x < b[3] + edge && z > b[2] - edge && z < b[5] + edge;
const radius = id => id === "silver_spoon" ? .079 : id === "brass_key" ? .05 : id === "mirror_shard" ? .044 : .025;
// These obstacles are baked into the room model. A thief can step over
// them but cannot lay a key through the middle of a bone or the old spoon.
const clutter = [
  [.516, 1.182, .682, 1.25, .015, 0],
  [.652, 1.199, .7, 1.059, .012, 0],
  [.567, 1.132, .61, 1.085, .012, 0],
  [.737, 1.194, .753, 1.178, .01, 0],
  [.727, 1.319, .765, 1.31, .011, 0],
  [-.933, -.30, -.793, -.109, .016, .82],
  ...TABLE_THINGS.map(({ at: [x, y, z], size }) => [x, z, x, z, Math.max(size[0], size[2]) / 2, y]),
];
function crosses(x, z, r, [a, b, c, d, width]) {
  const u = c - a, v = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a - t * u, z - b - t * v) < r + width;
}

// The original settler already scores loose food against the whole open
// mouth. Offer the same points for the bones baked into the kitchen floor
// and the finds nobody has taken yet. Never add colliders to Blood.
const fragments = [];
for (const [a, b, c, d, r, y] of clutter) {
  const n = Math.ceil(Math.hypot(c - a, d - b) / (r * 1.5));
  for (let i = 0; i <= n; ++i) {
    const t = i / (n || 1);
    fragments.push({ x: a + (c - a) * t, z: b + (d - b) * t, y, r: r + .003 });
  }
}
export function clearGround(player, finds) {
  aroundSack.set(player, p => {
    const near = t => Math.abs(p.y - t.y) < .04 && Math.abs(p.x - t.x) < .53 && Math.abs(p.z - t.z) < .53;
    const loose = fragments.filter(near);
    for (const f of finds) {
      if (!f.owner && near(f)) loose.push({ x: f.x, z: f.z, r: radius(f.itemId) });
    }
    return loose;
  });
}

export function areaAt({ x, z }) {
  const room = AREAS.find(a => !a.way && x >= a.x[0] && x <= a.x[1] && z >= a.z[0] && z <= a.z[1]);
  return ["hall", "pantry", "kitchen", "bedroom"].includes(room?.name) ? room.name : "walls";
}

// Pre-filter a palm-sized patch. Only called for a deliberate set-down or
// once at a loss. The first candidate is straight down at the foot.
export function patch(game, finds, p) {
  const { x, y, z } = p;
  const local = solids.filter(b => b[1] < y + .12 && b[4] > y - .12 && inside(b, x, z, .56));
  const blocked = local.filter(b => b[1] < y + .045 && b[4] > y + .005);
  const surface = local.filter(b => Math.abs(y - b[4]) <= .006);
  const scraps = clutter.filter(c => Math.abs(c[5] - y) < .012);
  const near = game.items.filter(it => !it.bagged && !it.held && !it.inHand &&
    Math.abs(it.y - y) < .06 && Math.hypot(it.x - x, it.z - z) < .6);
  function free(a, b, r) {
    if (Math.abs(y) > .006 && !surface.some(s => inside(s, a, b, -r))) return false;
    if (blocked.some(s => inside(s, a, b, r))) return false;
    if (scraps.some(s => crosses(a, b, r, s))) return false;
    for (const f of finds) {
      if (!f.owner && Math.abs(y - f.y) < .042 && Math.hypot(f.x - a, f.z - b) < r + radius(f.itemId) + .002) return false;
    }
    for (const item of near) {
      const [w, , h] = item.size;
      if (Math.hypot(item.x - a, item.z - b) < r + .42 * Math.max(w, h)) return false;
    }
    // Never move a piece through a door leaf, a skirting board or a leg.
    const steps = Math.ceil(Math.hypot(a - x, b - z) / .022);
    for (let i = 1; i < steps; ++i) {
      if (blocked.some(s => inside(s, x + (a - x) * i / steps, z + (b - z) * i / steps, .012))) return false;
    }
    return true;
  }
  return function land(f, spill = false) {
    const r = radius(f.itemId);
    for (let i = 0; i < (spill ? 81 : 15); ++i) {
      const a = (p.yaw || 0) + i * 2.39996323;
      const d = .034 * Math.sqrt(i);
      const u = x - Math.sin(a) * d, v = z - Math.cos(a) * d;
      if (!free(u, v, r)) continue;
      const rest = y < .001 && Math.hypot(u - .62, v - 1.2) < .19 ? -5.5 : 0;
      Object.assign(f, { owner: null, x: u, y, z: v, turn: a, rest });
      return true;
    }
    return false;
  };
}

// The false bottom travels home. Everything else becomes the same physical
// piece again, with its wax and a new revision. A badly crowded ledge can
// run out of space. In that case keep the last legal spot for that piece.
export function spill(actor, finds, saved) {
  const { game, foothold, picks } = actor;
  const p = foothold ?? game.player;
  const land = patch(game, finds, p), loose = [];
  for (const f of [...picks].sort((a, b) => radius(b.itemId) - radius(a.itemId))) {
    if (f.itemId === saved) { saved = null; continue; }
    if (land(f, true)) loose.push(f);
    else f.owner = null;
    f.version++;
  }
  return loose;
}
