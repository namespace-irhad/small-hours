// A thief's own pencil tracing of a night in the House. Coordinates are
// centimetres, time tenths of a second. Never list a companion, a monster,
// a room key or the contents of an unclaimed pocket on the drawing.
import { good } from "./catalog.js";

const LIMIT = 144;
export const BEND = 0, FIND = 1, LAY = 2, GRAB = 3, GLASS = 4, SUPPER = 5;
const within = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
export function validTrace(entry) {
  const trace = entry.trace;
  if (trace === undefined) return true;
  return entry.id === "house" && Array.isArray(trace) && trace.length > 0 && trace.length <= LIMIT &&
    trace.every((point, i) => Array.isArray(point) &&
      (point.length === 4 || point.length === 5 && [FIND, LAY].includes(point[3]) && good(point[4])) &&
      within(point[0], -740, 240) && within(point[1], -430, 430) &&
      within(point[2], i ? trace[i - 1][2] : 0, 6000) && within(point[3], BEND, SUPPER));
}

export function lastTrace(profile, start = profile.voyages.length - 1) {
  for (let i = start; i >= 0; --i) if (profile.voyages[i]?.trace) return i;
  return -1;
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

// Prefer straight stretches when the thread runs short. Keep the first
// knot, the last, and the discontinuity from a hand to the kitchen jar.
function shorten(trace) {
  let best = Infinity, index;
  for (let i = 1; i < trace.length - 1; i++) {
    const a = trace[i - 1], b = trace[i], c = trace[i + 1];
    if (b[3] === GLASS || c[3] === GLASS) continue;
    const cost = distance(a, b) + distance(b, c) - distance(a, c) + (b[3] ? 1000 : 0);
    if (cost < best) { best = cost; index = i; }
  }
  trace.splice(index ?? 1, 1);
}

function straight(a, b, c) {
  const x = b[0] - a[0], z = b[1] - a[1], u = c[0] - b[0], v = c[1] - b[1];
  return x * u + z * v > 0 && Math.abs(x * v - z * u) <= 1.25 * distance(a, c);
}

export function tracing(game) {
  let phase = "", due = 0, waiting;
  const trace = [];
  function mark(event = BEND, itemId, finish = false) {
    const mode = game.mode, clock = game.night.clock;
    if (mode !== phase) {
      if (mode === "caught") event = GRAB;
      if (mode === "jar") event = GLASS;
      phase = mode;
    }
    if (!event && !finish && (mode !== "play" || clock < due)) return;
    due = clock + .1;
    const { x, z } = game.player;
    const p = [Math.round(100 * x), Math.round(100 * z), Math.min(6000, Math.round(10 * clock)), event];
    if ((event === FIND || event === LAY) && itemId) p.push(itemId);
    const last = trace.at(-1);
    if (last && !event && !finish && p[0] === last[0] && p[1] === last[1]) {
      waiting = p;
      return;
    }
    // A hide under the bed should read as a pause, not one long stride.
    if (waiting && waiting[2] - last[2] >= 5 && !finish) trace.push(waiting);
    else if (trace.length > 1 && !last[3] && event !== GLASS && p[2] - last[2] < 5 && straight(trace.at(-2), last, p)) {
      trace.pop();
    }
    waiting = undefined;
    if (finish && last && last[0] === p[0] && last[1] === p[1] && last[2] === p[2]) return;
    trace.push(p);
    while (trace.length > LIMIT) shorten(trace);
  }
  mark();
  return { mark, finish() { mark(BEND, undefined, true); return trace; } };
}
