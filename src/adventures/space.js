import { THIEF, clamp } from "./measure.js";

// A support must actually meet the sole. A rail only breaks a trace if it
// bears the thief. Neighbouring strips are never treated as magic triggers.
const EPS = 1e-7;
export const RISER = 0.021;
export function overlaps(b, x, z, r) {
  if (b.radius) return (x - b.x) ** 2 + (z - b.z) ** 2 < (r + b.radius) ** 2;
  if (r <= 0) return x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2];
  const dx = x - clamp(x, b.min[0], b.max[0]), dz = z - clamp(z, b.min[2], b.max[2]);
  return dx * dx + dz * dz < r * r;
}

// Sweep the whole sole across a ledge. The nearest point to a rectangle
// lies at an endpoint, crossing one of its sides, or opposite a corner.
// Sparse point samples missed a diagonal clip on the second pier tread.
function crosses(b, a, to, r) {
  const dx = to.x - a.x, dz = to.z - a.z, square = dx * dx + dz * dz;
  if (overlaps(b, a.x, a.z, r) || overlaps(b, to.x, to.z, r)) return true;
  if (square < EPS * EPS) return false;
  const inside = (t) => t > 0 && t < 1 && overlaps(b, a.x + dx * t, a.z + dz * t, r);
  const near = (x, z) => inside(((x - a.x) * dx + (z - a.z) * dz) / square);
  if (b.radius) return near(b.x, b.z);
  for (const v of [b.min, b.max]) {
    if (Math.abs(dx) > EPS && inside((v[0] - a.x) / dx)) return true;
    if (Math.abs(dz) > EPS && inside((v[2] - a.z) / dz)) return true;
    if (near(v[0], b.min[2]) || near(v[0], b.max[2])) return true;
  }
  return false;
}

// Segment against a vertical interval and either two slabs or a round post.
// Restrict both tests to the same times on the ray, so the rail near one's
// toes never prevents picking up a ring held at eye level.
function blocks(b, a, dx, dy, dz, apart) {
  let lo = 0, hi = 1;
  const start = b.radius ? 1 : 0, end = b.radius ? 1 : 2;
  for (let i = start; i <= end; i++) {
    const origin = i === 0 ? a.x : i === 1 ? a.y : a.z;
    const step = i === 0 ? dx : i === 1 ? dy : dz;
    const near = b.min[i] - apart - origin, far = b.max[i] + apart - origin;
    if (Math.abs(step) < EPS) {
      if (near >= 0 || far <= 0) return false;
    } else {
      lo = Math.max(lo, (step > 0 ? near : far) / step);
      hi = Math.min(hi, (step > 0 ? far : near) / step);
      if (lo >= hi - EPS) return false;
    }
  }
  if (!b.radius) return true;
  const x = a.x - b.x, z = a.z - b.z;
  const t = clamp(-(x * dx + z * dz) / Math.max(EPS, dx * dx + dz * dz), lo, hi);
  return (x + dx * t) ** 2 + (z + dz * t) ** 2 < (b.radius + apart) ** 2;
}

export function makeSpace(level) {
  const pitch = 0.28, pad = 0.09, grid = new Map(), key = (x, z) => x * 4096 + z;
  const cell = (x) => Math.floor(x / pitch), empty = [];
  // The gangway is indexed at construction and only becomes solid on use.
  for (const b of level.boxes) {
    for (let x = cell(b.min[0] - pad); x <= cell(b.max[0] + pad); x++)
      for (let z = cell(b.min[2] - pad); z <= cell(b.max[2] + pad); z++) {
        const i = key(x, z);
        if (!grid.has(i)) grid.set(i, []);
        grid.get(i).push(b);
      }
  }
  const nearby = (x, z) => grid.get(key(cell(x), cell(z))) ?? empty;
  const spans = level.boxes.filter((b) => b.kind === "line" || b.kind === "riser");
  // A partner can pull the cord in the middle of a fall off the anvil.
  // Keep the line rolled here for the fraction of a second it takes the
  // thief to clear it. Neither lift him up nor cut through his head.
  function payOut(p) {
    const occupied = spans.some((b) => b.max[1] > p.y + EPS &&
      b.min[1] < p.y + THIEF.height - EPS && overlaps(b, p.x, p.z, THIEF.radius));
    level.shortcut.pending = occupied;
    level.shortcut.active = !occupied;
  }
  function hit(x, y, z, height, r = THIEF.radius, rise = RISER) {
    for (const b of nearby(x, z)) {
      if (b.active && b.max[1] > y + rise + EPS && b.min[1] < y + height - EPS && overlaps(b, x, z, r)) return b;
    }
    return null;
  }
  // The highest surface at or under y. The common floor is the zero plane.
  function support(x, y, z, r = 0) {
    let height = 0, result = null;
    for (const b of nearby(x, z)) {
      const h = b.max[1];
      if (b.active && h > height && h <= y + EPS && overlaps(b, x, z, r)) {
        height = h;
        result = b;
      }
    }
    return result;
  }
  const ground = (x, y, z, r = 0) => support(x, y, z, r)?.max[1] ?? 0;
  const face = (b, p) => b.materialAt ? b.materialAt(p.x, p.z) : b.surface;
  function surface(p) {
    const centre = support(p.x, p.y + 0.003, p.z, 0.006);
    // Gravity keeps a heel on a high edge until the whole sole clears.
    // Use that same support for prints and sound. A foot on the ground
    // beside a taller rail still belongs to the ground.
    if (p.y > (centre?.max[1] ?? 0) + 0.003) {
      const heel = support(p.x, p.y + EPS, p.z, THIEF.radius);
      if (heel && heel.max[1] >= p.y - EPS) return face(heel, p);
    }
    return centre ? face(centre, p) : level.floor(p.x, p.z);
  }
  function roof(p, r = THIEF.radius) {
    let top = Infinity;
    for (const b of nearby(p.x, p.z)) {
      const h = b.min[1];
      if (b.active && h >= p.y && h < top && overlaps(b, p.x, p.z, r)) top = h;
    }
    return top - p.y;
  }
  function clear(a, b, margin = 0) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const list = Math.max(Math.abs(dx), Math.abs(dz)) + margin < pad ? nearby(a.x, a.z) : level.boxes;
    for (const box of list) {
      if (box.active && blocks(box, a, dx, dy, dz, margin)) return false;
    }
    return true;
  }
  function climb(a, to) {
    const r = THIEF.radius;
    const left = Math.min(a.x, to.x) - r, right = Math.max(a.x, to.x) + r;
    const near = Math.min(a.z, to.z) - r, far = Math.max(a.z, to.z) + r;
    for (const b of level.boxes) {
      if (!b.active || b.max[1] <= to.y + RISER + EPS || b.min[1] >= to.y + THIEF.height - EPS ||
          b.max[0] <= left || b.min[0] >= right || b.max[2] <= near || b.min[2] >= far) continue;
      if (crosses(b, a, to, r)) return false;
    }
    return true;
  }
  // Drop-in queries for the original figure's createGround interface. It
  // uses X,Z,Y in that order and null for an obstruction. Keep the active
  // checks live so an unfurled spool or a retracted stem takes effect.
  const footing = {
    ground(x, z, y) {
      return hit(x, y, z, .03, .004, .034) ? null : ground(x, y + .034, z, .004);
    },
    face(from, way, low, high) {
      const dx = -Math.sin(way), dz = -Math.cos(way), y = (low + high) / 2;
      for (let d = .01; d < .12; d += .002) {
        const x = from.x + dx * d, z = from.z + dz * d;
        if (hit(x, y, z, 0, 0, 0)) return d;
      }
      return .05;
    },
  };
  return { nearby, hit, support, ground, surface, roof, clear, payOut, climb, footing };
}
