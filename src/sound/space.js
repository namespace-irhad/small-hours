// How sound travels in his kitchen: what stands in its way, and the echo of
// stone walls. Everything in metres of the layout.
import { BOXES, HOLE } from "../layout.js";

// The furniture that is big enough to throw a shadow of sound.
const BIG = BOXES.filter((b) => ["tabletop", "seat", "barrel", "bench-top", "chest", "sack", "firewood", "basket"].includes(b.name));

function crosses(box, a, b) {
  let from = 0.02, to = 0.98;
  for (const [i, k] of [[0, "x"], [1, "y"], [2, "z"]]) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-6) {
      if (a[k] < box.min[i] || a[k] > box.max[i]) return false;
      continue;
    }
    const p = (box.min[i] - a[k]) / d, q = (box.max[i] - a[k]) / d;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  return from < to;
}
// The hole in the front wall lets sound through only where it is open.
function walled(ear, to) {
  if (ear.z <= HOLE.z || to.z >= HOLE.z) return false;
  const t = (ear.z - HOLE.z) / (ear.z - to.z), x = ear.x + (to.x - ear.x) * t, y = ear.y + (to.y - ear.y) * t;
  return Math.abs(x - HOLE.x) > HOLE.width / 2 || y > HOLE.height;
}

const point = { x: 0, y: 0, z: 0 }, around = [[0, 0.01], [0.18, 0.01], [-0.18, 0.01], [0, 0.16], [0, 0.06]];
// 0 open, 1 fully behind something. Five lines around the source, so that it
// changes softly at an edge.
export function hidden(ear, source) {
  let shut = 0;
  for (const [x, y] of around) {
    point.x = source.x + x;
    point.y = source.y + y;
    point.z = source.z;
    if (walled(ear, point) || BIG.some((b) => crosses(b, ear, point))) shut++;
  }
  return shut / around.length;
}

// Stone all round, hides and wood in between: a second of echo, dark at the end.
export function echo(ctx, seconds = 1.25) {
  const rate = ctx.sampleRate, n = Math.round(rate * seconds), buffer = ctx.createBuffer(2, n, rate);
  let seed = 11;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let c = 0; c < 2; c++) {
    const x = buffer.getChannelData(c);
    let low = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      low += (random() * 2 - 1 - low) * (0.65 * Math.exp(-t * 4.5) + 0.05);
      x[i] = low * Math.exp((-6.9 * t) / seconds) * Math.min(1, t / 0.03) * 0.5;
    }
    // The nearest walls, the floor, the beams.
    for (let k = 0; k < 9; k++) x[Math.round((0.007 + k * 0.0052 + random() * 0.004) * rate)] += (random() < 0.5 ? -1 : 1) * 0.55 * Math.exp(-k * 0.28);
    for (let i = 0; i < n; i++) sum += x[i] * x[i];
    for (let i = 0; i < n; i++) x[i] /= Math.sqrt(sum);
  }
  return buffer;
}
