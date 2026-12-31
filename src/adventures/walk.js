// Only the surfaces are new. Follow the gait, eye height, automatic climbs,
// load and breath of rules/game.blood and sneak.blood so existing hands,
// shoulders and feet can use the same public player state on either trip.
import { STEP, THIEF, clamp, flat, here, mix, pt, smooth } from "./measure.js";
import { RISER } from "./space.js";

const LOW = 0.11, SOLE = THIEF.radius;
const ACCELERATION = 8, STAND = .48, SHORTEN = .42;
const height = (low) => mix(THIEF.height, LOW, low);
const noise = { stone: 1, wood: 1.1, board: 1.3, cloth: 0.43, crust: 0.94, brine: 1.25, rail: 1.6, ash: 0.63, metal: 1.85 };

export function traveller(start) {
  return {
    player: { ...start, yaw: 0, pitch: 0, still: 0, vx: 0, vy: 0, vz: 0, speed: 0, foot: 1, grounded: true,
      fear: 0, stunned: 0, light: 1, load: 0, act: null, climbing: null, carrying: null, bag: [],
      purse: { filled: 0, fresh: 0, looking: false, next: false, shown: 0, turned: 0, refused: -1 } },
    body: { low: 0, roof: false, air: 1, effort: 0, phase: 0, holding: false, spent: false, held: 0,
      hasSack: true, sack: { ...start, flying: false }, crumbs: 3, slip: 0, inside: 0, left: [] },
    stride: 0, edge: 0, pushing: 0, wall: null, running: false,
  };
}

function breathe(g, input) {
  const p = g.player, b = g.body;
  const hard = clamp((p.speed - 0.24) / 0.3) * (1 + p.load);
  b.effort = clamp(b.effort + STEP * (hard > 0 ? 0.3 * hard : -0.14));
  if (input.low && p.still > 0.3 && !p.act && !p.climbing && !b.spent) {
    b.holding = true;
    b.held += STEP;
    b.air = Math.max(0, b.air - STEP * (1 + 2 * b.effort) / 8);
    if (b.air > 0) return;
    b.spent = true;
    b.phase = 0.4;
    b.effort = Math.max(b.effort, 0.55);
    g.sound("gasp", p, 0.16);
  } else if (b.holding && b.held > 2) g.sound("gasp", p, 0.015 + 0.06 * (1 - b.air));
  b.holding = false;
  b.held = 0;
  b.air = clamp(b.air + STEP / (b.spent ? 5 : 3.5));
  if (b.air > 0.5) b.spent = false;
  b.phase = (b.phase + STEP / (3.8 - 2.5 * Math.max(b.effort, 0.7 * p.fear))) % 1;
}

function stoop(g, input, dx, dz) {
  const { player: p, body: b, space } = g;
  b.roof = space.roof(p) < THIEF.height;
  const d = 0.034 + 0.16 * p.speed;
  const x = p.x + dx * d, z = p.z + dz * d;
  const wall = space.hit(x, p.y, z, THIEF.height);
  const tunnel = wall && wall.min[1] >= p.y + LOW && !space.hit(x, p.y, z, LOW);
  if (input.low || b.roof || tunnel) b.low = Math.min(1, b.low + STEP / (p.speed > 0.35 ? 0.15 : 0.32));
  else {
    const up = Math.max(0, b.low - STEP / STAND);
    if (!space.hit(p.x, p.y, p.z, height(up))) b.low = up;
  }
}

// Check the top, and headroom at the foot of the wall as well. A slab
// projecting over either end of the climb can make a ledge unreachable.
function attempt(g, dx, dz) {
  const { player: p, space } = g, h = height(g.body.low);
  const wall = space.hit(p.x + dx * 0.014, p.y, p.z + dz * 0.014, h);
  if (!wall || wall.surface === "none" || wall.max[1] - p.y > THIEF.climb || !p.grounded) {
    g.pushing = 0;
    g.wall = null;
    return;
  }
  if (wall !== g.wall) { g.wall = wall; g.pushing = 0; }
  if ((g.pushing += STEP) <= 0.14) return;
  const y = wall.max[1], rise = y - p.y;
  if (space.hit(p.x, p.y, p.z, rise + THIEF.height)) return;
  const x = clamp(p.x + dx * 0.092, wall.min[0] + 0.02, wall.max[0] - 0.02);
  const z = clamp(p.z + dz * 0.092, wall.min[2] + 0.02, wall.max[2] - 0.02);
  if (space.ground(x, y, z) < y - 1e-5 || space.hit(x, y, z, THIEF.height)) return;
  const to = pt(x, y, z);
  if (flat(to, p) > 0.145 || !space.climb(p, to)) return;
  p.climbing = { from: here(p), to, t: 0, time: (0.55 + 3.1 * rise) * (1 + 0.4 * p.load), hop: false };
  p.vx = p.vy = p.vz = 0;
  g.pushing = 0;
  g.sound("climb", p, 0.05 * (1 + p.load) * (noise[wall.surface] ?? 1), wall.surface);
}

function rise(g) {
  const { player: p, body: b } = g, c = p.climbing;
  const u = c.t = Math.min(1, c.t + STEP / c.time);
  b.low = Math.max(0, b.low - STEP / 0.46);
  // Even on the tallest climb he must clear the normal step height before
  // moving into the face of the block.
  const across = smooth(0.58, 1, u);
  const up = smooth(0, 0.7, u);
  p.x = mix(c.from.x, c.to.x, across);
  p.y = mix(c.from.y, c.to.y, up);
  p.z = mix(c.from.z, c.to.z, across);
  p.still = 0;
  p.speed = 0.12;
  if (u === 1) {
    p.speed = 0;
    p.climbing = null;
    g.stride = 0;
    g.sound("land", p, 0.038 * (1 + p.load), g.space.surface(p));
  }
}

function gravity(g) {
  const p = g.player;
  // The edge must clear the whole body before a long drop. Otherwise the
  // far side of his heel can end up trapped inside a solid after landing.
  const near = g.space.ground(p.x, p.y + RISER, p.z, 0.013);
  const h = p.y - near > RISER ? g.space.ground(p.x, p.y + RISER, p.z, SOLE) : near;
  p.vy -= STEP * 9.8;
  if (p.y + p.vy * STEP > h && (!p.grounded || p.y - h > RISER)) {
    p.grounded = false;
    p.y += p.vy * STEP;
    return;
  }
  if (!p.grounded && p.vy < -0.35) {
    if (p.vy < -2.6) p.stunned = 0.73;
    g.sound("land", pt(p.x, h, p.z), Math.min(1, -p.vy * 0.15 * (1 + p.load)), g.space.surface(pt(p.x, h, p.z)));
  }
  p.grounded = true;
  p.y = h;
  p.vy = 0;
}

function step(g, run) {
  const p = g.player, surface = g.space.surface(p), hard = noise[surface] ?? 1;
  const tread = g.gear.has("felt_wraps") ? 0.44 : 1;
  const loud = (run ? 0.4 * hard ** 0.6 : 0.055 * hard) * (1 + 0.9 * p.load) * (1 - (run ? 0.5 : 0.65) * g.body.low);
  p.foot *= -1;
  g.sound("step", p, Math.min(1, loud * tread + g.clink * (run ? 1 : 0.16)), surface);
}

function pace(p, run, wrapped) {
  const load = .8 * p.load, snug = clamp(2 * p.purse.filled - 1);
  const grip = wrapped ? .94 : 1;
  const full = run ? .62 * grip * (1 - .45 * load) : .21 * (1 - .35 * load);
  return full * (1 - .16 * snug);
}

// How long to clear a spot from rest in the open. Allow for the slower
// of the two soles. The exponential pickup gives away at most v / k of
// distance. Rising out of a crouch loses v * SHORTEN * STAND / 2 more.
export function escapeTime(p, distance) {
  return distance / pace(p, true, true) + 1 / ACCELERATION + SHORTEN * STAND * .5;
}

export function walk(g, input) {
  const { player: p, body: b, space } = g;
  p.yaw = input.yaw;
  p.pitch = input.pitch;
  p.stunned = Math.max(0, p.stunned - STEP);
  breathe(g, input);
  if (p.climbing) return rise(g);
  const size = Math.hypot(input.x, input.z), k = 1 / Math.max(1, size);
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const dx = k * (input.x * c + input.z * s), dz = k * (input.z * c - input.x * s);
  stoop(g, input, dx, dz);
  const busy = (p.act && p.act.kind !== "throw") || p.purse.looking || g.pinned;
  const run = g.running = input.run && !b.roof && !busy;
  const stride = pace(p, run, g.gear.has("felt_wraps"));
  const speed = busy ? 0 : stride * (1 - (run ? SHORTEN : .45) * b.low) * (p.stunned > 0 ? .15 : 1);
  const f = 1 - Math.exp(-STEP * (p.grounded ? (run ? ACCELERATION : 12) : 1.5));
  p.vx += (dx * speed - p.vx) * f;
  p.vz += (dz * speed - p.vz) * f;
  const x = p.x, z = p.z, heightNow = height(b.low);
  // Along a post or at a box corner, dropping an entire axis can leave him
  // walking into the very same corner. Remove only the inward velocity. A
  // second, independent solid still gets the axis checks below.
  const touch = space.hit(x + p.vx * STEP, p.y, z + p.vz * STEP, heightNow);
  if (touch) {
    const nx = x - (touch.radius ? touch.x : clamp(x, touch.min[0], touch.max[0]));
    const nz = z - (touch.radius ? touch.z : clamp(z, touch.min[2], touch.max[2]));
    const push = Math.min(0, p.vx * nx + p.vz * nz) / Math.max(1e-8, nx * nx + nz * nz);
    p.vx -= push * nx;
    p.vz -= push * nz;
  }
  const nextX = x + p.vx * STEP, nextZ = z + p.vz * STEP;
  if (!touch || !space.hit(nextX, p.y, nextZ, heightNow)) {
    p.x = nextX;
    p.z = nextZ;
  } else {
    if (space.hit(nextX, p.y, z, heightNow)) p.vx = 0;
    else p.x = nextX;
    if (space.hit(p.x, p.y, nextZ, heightNow)) p.vz = 0;
    else p.z = nextZ;
  }
  const drop = p.grounded && p.y - space.ground(p.x, p.y, p.z, SOLE) > 0.26;
  if (drop && (size < 0.1 || (g.edge += STEP) < (run ? 0.12 : 0.46))) {
    p.x = x;
    p.z = z;
    p.vx = p.vz = 0;
  } else if (!drop) g.edge = Math.max(0, g.edge - STEP * 2);
  gravity(g);
  p.speed = Math.hypot(p.vx, p.vz);
  p.still = p.speed < 0.01 ? p.still + STEP : 0;
  if (!busy && size > 0.1) attempt(g, dx, dz);
  else { g.wall = null; g.pushing = 0; }
  if (p.grounded && !p.climbing) {
    g.stride += Math.hypot(p.x - x, p.z - z);
    const length = run ? 0.15 : 0.085 - 0.03 * b.low;
    if (g.stride >= length) {
      g.stride %= length;
      step(g, run);
    }
  }
}
