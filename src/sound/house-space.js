// How sound gets from one place in the house to another. Numbers from
// next/HOUSE.md and next/house-rules/layout.js (AREAS); change them here when they change there. y = 0 is the floor.
import { hidden } from "./space.js";

const box = (x, z, top = 9) => ({ x, z, top });
// The first match counts, so the ways in the walls come first. Rooms reach to
// the middle of their walls, or a doorway would belong to nobody.
export const ZONES = {
  front: [box([-1.9, 2.2], [1.9, 2.4], 0.42), box([-2.1, -1.9], [1.9, 2.4], 0.42), box([0.35, 1.05], [2.4, 3.0], 0.42)],
  corner: [box([-2.2, -1.85], [2.4, 3.5], 0.35)],
  middle: [box([-5.2, -3.8], [0.6, 1.4], 0.42)],
  kitchen: [box([-2.2, 2.3], [-2.6, 2.0])],
  hall: [box([-3.8, -2.2], [-4.2, 4.2])],
  pantry: [box([-6.3, -3.8], [1.0, 4.0])],
  bedroom: [box([-7.3, -3.8], [-4.0, 1.0])],
};
export const isWay = (zone) => zone === "front" || zone === "corner" || zone === "middle";

// Openings. axis: the wall stands at this x or z. u: from, to along the wall.
// hinge: a leaf hangs at the far end of u and leaves the near end free.
export const PORTALS = [
  { name: "kitchen", a: "kitchen", b: "hall", axis: "x", at: -2.2, u: [1.0, 1.8], h: 2.15, hinge: true },
  { name: "pantry", a: "hall", b: "pantry", axis: "x", at: -3.8, u: [2.2, 2.9], h: 2.05 },
  { name: "bedroom", a: "hall", b: "bedroom", axis: "x", at: -3.8, u: [-1.6, -0.8], h: 2.15 },
  { name: "kitchenHole", a: "kitchen", b: "front", axis: "z", at: 1.9, u: [1.25, 1.45], h: 0.24, hole: true },
  { name: "bend", a: "front", b: "corner", axis: "z", at: 2.4, u: [-2.1, -1.9], h: 0.24, hole: true },
  { name: "crack", a: "corner", b: "hall", axis: "x", at: -2.2, u: [3.1, 3.3], h: 0.24, hole: true },
  { name: "hallHole", a: "hall", b: "middle", axis: "x", at: -3.8, u: [0.85, 1.05], h: 0.24, hole: true },
  { name: "bedroomHole", a: "middle", b: "bedroom", axis: "z", at: 0.6, u: [-5.1, -4.9], h: 0.24, hole: true },
  { name: "pantryHole", a: "middle", b: "pantry", axis: "z", at: 1.4, u: [-5.1, -4.9], h: 0.24, hole: true },
];
// Walls for the straight line. thick 1: plaster on timber. The thief's ways
// have only a board between him and the room.
const WALLS = [
  { axis: "x", at: -2.2, u: [-2.6, 1.9], thick: 1 },
  { axis: "z", at: 1.9, u: [-2.2, 2.3], thick: 0.5 },
  { axis: "x", at: -2.2, u: [1.9, 4.2], thick: 0.5 },
  { axis: "x", at: -3.8, u: [-4.2, 0.6], thick: 1 },
  { axis: "x", at: -3.8, u: [0.6, 1.4], thick: 0.5 },
  { axis: "x", at: -3.8, u: [1.4, 4.2], thick: 1 },
  { axis: "z", at: 0.6, u: [-7.3, -3.75], thick: 0.6 },
  { axis: "z", at: 1.4, u: [-7.3, -3.75], thick: 0.6 },
];

export function where(p) {
  for (const zone in ZONES) for (const b of ZONES[zone]) if (p.x >= b.x[0] && p.x < b.x[1] && p.z >= b.z[0] && p.z < b.z[1] && p.y < b.top) return zone;
  return p.x > -2.2 ? "kitchen" : p.x > -3.8 ? "hall" : p.z > 1 ? "pantry" : "bedroom";
}

// Every way through the openings from one zone to another, no zone twice.
const routes = {};
(function find(from, zone, list, seen) {
  if (list.length) (routes[from + ">" + zone] ??= []).push(list);
  if (list.length < 4) for (const p of PORTALS) {
    const next = p.a === zone ? p.b : p.b === zone ? p.a : null;
    if (next && !seen.includes(next)) find(from, next, [...list, p], [...seen, next]);
  }
  if (!list.length) { const rest = Object.keys(ZONES).slice(Object.keys(ZONES).indexOf(from) + 1); if (rest[0]) find(rest[0], rest[0], [], [rest[0]]); }
})("front", "front", [], ["front"]);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), clear = (o) => { const t = clamp(o / 0.3, 0, 1); return t * t * (3 - 2 * t); };
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const other = (axis) => (axis === "x" ? "z" : "x");

// Pulls a string through the openings: where it touches them is where the
// sound comes round the corner.
function pull(ear, source, list, doors) {
  const points = list.map((p) => ({ [p.axis]: p.at, [other(p.axis)]: (p.u[0] + p.u[1]) / 2, y: Math.min(p.h * 0.5, 1) }));
  for (let n = 0; n < 7; n++) list.forEach((p, i) => {
    const a = points[i - 1] ?? ear, b = points[i + 1] ?? source, da = Math.abs(a[p.axis] - p.at), t = da / (da + Math.abs(b[p.axis] - p.at) || 1), u = other(p.axis),
      mid = (p.u[0] + p.u[1]) / 2, half = ((p.u[1] - p.u[0]) / 2) * Math.max(0.05, doors[p.name] ?? 1);
    points[i][u] = p.hinge ? clamp(a[u] + (b[u] - a[u]) * t, p.u[0], p.u[0] + 2 * half) : clamp(a[u] + (b[u] - a[u]) * t, mid - half, mid + half);
    points[i].y = clamp(a.y + (b.y - a.y) * t, 0.02, p.h);
  });
  const all = [ear, ...points, source];
  let long = 0, bend = 0, gain = 1, hz = 1;
  for (let i = 1; i < all.length; i++) long += far(all[i - 1], all[i]);
  for (let i = 1; i < all.length - 1; i++) {
    const a = all[i - 1], p = all[i], b = all[i + 1], la = far(a, p), lb = far(p, b), door = list[i - 1];
    const turn = la < 0.02 || lb < 0.02 ? 0 : Math.acos(clamp(((p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y) + (p.z - a.z) * (b.z - p.z)) / (la * lb), -1, 1));
    bend += turn;
    if (door.hole) gain *= 1 - 0.7 * clamp(turn / 0.6, 0, 1); // little gets round into a hole
    const open = clear(doors[door.name] ?? 1);
    gain *= 0.25 + 0.75 * open;
    hz *= 0.05 + 0.95 * open;
  }
  gain *= 0.72 ** (list.length - 1); // from room to room it has to spread anew
  return { all, long: Math.max(long, 0.02), bend, gain: gain * Math.exp(-0.5 * bend), hz: hz * Math.exp(-1.7 * bend) };
}

const OPEN = 19000;
// Two ways to be heard at once. air: round the corners, from the direction of
// the last opening, brighter. wall: straight on, only the low end, but from
// where it really is. at = where to put the sound so that direction and
// distance are right. zone tells which echo it gets.
export function travel(ear, source, doors = {}) {
  const from = where(ear), to = where(source);
  let air;
  if (from === to) {
    air = { at: { x: source.x, y: source.y, z: source.z }, gain: 1, hz: OPEN, bend: 0, long: far(ear, source) };
    if (from === "kitchen") air.hz *= 0.055 ** hidden(ear, source);
  } else {
    let best, score = -1;
    for (const list of routes[from + ">" + to] ?? []) {
      const r = pull(ear, source, list, doors), s = (r.gain * r.hz ** 0.4) / (0.5 + r.long);
      if (s > score) (score = s), (best = r);
    }
    if (!best) air = { at: { ...source }, gain: 0, hz: 200, bend: Math.PI, long: far(ear, source) };
    else {
      // Right at an opening the direction comes from beyond it.
      const [, p, q] = best.all, near = clamp(far(ear, p) / 0.35, 0, 1), one = far(ear, p) || 1, two = far(ear, q) || 1, d = {};
      for (const k of ["x", "y", "z"]) d[k] = ((p[k] - ear[k]) / one) * near + ((q[k] - ear[k]) / two) * (1 - near);
      const size = Math.hypot(d.x, d.y, d.z) || 1;
      for (const k of ["x", "y", "z"]) d[k] = ear[k] + (d[k] / size) * best.long;
      air = { at: d, gain: best.gain, hz: Math.max(120, OPEN * best.hz), bend: best.bend, long: best.long };
      // His furniture stands in the way inside the kitchen too.
      if (from === "kitchen") air.hz *= 0.3 ** hidden(ear, p);
      else if (to === "kitchen") air.hz *= 0.3 ** hidden(best.all.at(-2), source);
    }
  }
  let thick = 0;
  if (from !== to) for (const w of WALLS) {
    const a = ear[w.axis] - w.at, b = source[w.axis] - w.at;
    if (a * b >= 0) continue;
    const t = a / (a - b), u = other(w.axis), at = ear[u] + (source[u] - ear[u]) * t, y = ear.y + (source.y - ear.y) * t;
    if (at < w.u[0] || at > w.u[1] || PORTALS.some((p) => p.axis === w.axis && Math.abs(p.at - w.at) < 0.12 && at > p.u[0] && at < p.u[1] && y < p.h && (doors[p.name] ?? 1) > 0.3)) continue;
    thick += w.thick;
  }
  if (isWay(from) || isWay(to)) thick = Math.min(thick, 0.8); // the timbers carry it to an ear laid against them
  // A heavy step goes into the floor and the timbers. Somebody who is 20 cm tall
  // has his head nearly on them, so a wall keeps back less than one thinks.
  const wall = thick ? { gain: Math.min(1, 10 ** ((3 - 9 * thick) / 20)), hz: 780 / thick ** 0.6, thick } : { gain: 0, hz: 780, thick: 0 };
  return { from, to, air, wall };
}

// For a sound that has only one place in the mixer: direction and dullness of
// both ways weighed by how loud they are. In one room it changes nothing.
export function one(ear, source, doors) {
  const { from, to, air, wall } = travel(ear, source, doors);
  if (from === to) return { at: air.at, hz: air.hz };
  const straight = far(ear, source) || 1, a = (air.gain * (air.hz / OPEN) ** 0.15) / air.long, w = wall.gain / straight, k = w / (a + w || 1), dir = {};
  for (const c of ["x", "y", "z"]) dir[c] = ((air.at[c] - ear[c]) / air.long) * (1 - k) + ((source[c] - ear[c]) / straight) * k;
  const size = Math.hypot(dir.x, dir.y, dir.z) || 1, long = 1 / Math.max(1e-3, (air.gain / air.long) * (1 - k) + w * k);
  return { at: { x: ear.x + (dir.x / size) * long, y: ear.y + (dir.y / size) * long, z: ear.z + (dir.z / size) * long }, hz: Math.exp(Math.log(air.hz) * (1 - k) + Math.log(wall.hz) * k) };
}

// --- Echoes. Energy 1, so that a send of the same size is as loud everywhere.
const SHAPES = {
  // seconds, brightness, how fast it gets dark, spacing and weight of the first walls
  hall: { long: 1.05, bright: 0.5, dark: 3.5, gap: 0.0082, first: 0.6, count: 12 }, // long and narrow: a flutter
  pantry: { long: 0.32, bright: 0.45, dark: 8, gap: 0.0043, first: 0.5, count: 7 }, // sacks and meat swallow it
  bedroom: { long: 0.55, bright: 0.35, dark: 7, gap: 0.0078, first: 0.45, count: 8 },
  way: { long: 0.13, bright: 0.3, dark: 9, gap: 0.00115, first: 1, count: 16 }, // a box round his head
};
export function echoOf(ctx, name) {
  const s = SHAPES[name], rate = ctx.sampleRate, n = Math.round(rate * s.long), buffer = ctx.createBuffer(2, n, rate);
  let seed = 23;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let c = 0; c < 2; c++) {
    const x = buffer.getChannelData(c);
    let low = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      low += (random() * 2 - 1 - low) * (s.bright * Math.exp(-t * s.dark) + 0.05);
      x[i] = low * Math.exp((-6.9 * t) / s.long) * Math.min(1, t / 0.02) * 0.35;
    }
    for (let k = 1; k <= s.count; k++) x[Math.min(n - 1, Math.round((k * s.gap * (1 + (random() - 0.5) * 0.16) + 0.001) * rate))] += (k % 2 ? 1 : -1) * s.first * Math.exp(-k * 0.3);
    for (let i = 0; i < n; i++) sum += x[i] * x[i];
    for (let i = 0; i < n; i++) x[i] /= Math.sqrt(sum);
  }
  return buffer;
}
