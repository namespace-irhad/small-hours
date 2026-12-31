// Six simulated states and one cut for inspection. All poses, including
// the one on the ground, use the same panels, trim and world-space grip.
import { Group, Vector3 } from "three";
import shapes from "../assets/sack/shapes.bin.gz";
import { inflate } from "./render/load.js";
import { U, V, NECK, CUT, GRIPS, ease, fitRows, spreadPattern } from "./character/pattern.js";
import { sackBatch } from "./character/batch.js";
import { canvas } from "./character/canvas.js";
import { surface } from "./character/surface.js";
import { buttonholes } from "./character/buttonholes.js";
import { binding } from "./character/tape.js";
import { drawcord } from "./character/cord.js";
import { sling } from "./character/sling.js";
import { pinch } from "./character/rim.js";
import { carrier } from "./character/carrier.js";
import { lining } from "./character/lining.js";

export { U, V, NECK };
export const TALL = .082;
const spread = spreadPattern();
const N = U * V;
const { cos, sin, PI, min, max, abs } = Math;
const fall = Float32Array.from({ length: V }, (_, j) => ease(j, NECK + 1, V - 6));
// A parcel inside the bag holds the panels apart below the draw channel.
const supported = Float32Array.from({ length: V }, (_, j) => ease(j, .3, 7.0));
// The corners are already under tension when the passage between them
// opens. Keep the fingertips clear of the parcel as they take purchase.
const tension = Float32Array.from({ length: U * V }, (_, k) => {
  const i = k % U, j = (k / U) | 0;
  const dist = min(abs(i - GRIPS.L), abs(i - GRIPS.R));
  const here = (1 - ease(dist, 2, 11));
  return supported[j] + (1 - supported[j]) * here;
});
// A fold pulled under the rolling cuff, easing into the next two pleats.
const cuff = Float32Array.from({ length: U * 12 }, (_, k) => {
  const i = k % U, j = (k / U) | 0;
  const dx = i < 46 ? i - 35 : i - 57;
  // His left arm comes farther across the bread. Its rolled cuff
  // presses nearly 2 mm deeper than the one on the reaching side.
  const dent = i < 46 ? .0069 : .0088;
  return dent * Math.exp(-((dx / 7.2) ** 2)) * (1 - ease(j, 0, 12));
});
const room = Float32Array.from({ length: U * V }, (_, i) => {
  const r = Math.hypot(spread[3*i], spread[3*i+2]);
  return 1 / max(.028, r);
});
const puff = Float32Array.from({ length: V }, (_, j) => 1 - ease(j, 14, 29));
const shoulder = Float32Array.from({ length: V }, (_, j) => ease(j, NECK, 18));
let patterns;
async function load() {
  const raw = new Int16Array(await inflate(shapes));
  return Array.from({ length: 6 }, (_, i) => Float32Array.from(
    raw.subarray(i * N * 3, (i + 1) * N * 3), n => n / 200000));
}

// Patch from a worn-out workshirt. Lay the raw edge down into the seam
// and keep the centre just proud of the surrounding folds.
function darn(part, on) {
  const w = 20, h = 17;
  const patch = part((w + 1) * (h + 1), "patch");
  const index = [], marks = [], p = new Vector3(), n = new Vector3();
  const a = .09, c = cos(a), s = sin(a);
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
    const x = i / w - .5, y = j / h - .5, k = j * (w + 1) + i;
    const edge = 1 - max(abs(x), abs(y)) * 2;
    const u = 23 + (x * c * 18.5 - y * s * 13.8) * (1 + .03 * sin(9 * y));
    const v = 21 + (x * s * 14.8 + y * c * 13.8) * (1 + .04 * sin(7 * x + 1));
    marks.push({ u, v, out: .00013 + .00063 * ease(edge, 0, .19) });
    patch.uv.setXY(k, .001 + .248 * i / w, .668 + .33 * j / h);
    if (i < w && j < h) index.push(k, k + 1, k + w + 2, k, k + w + 2, k + w + 1);
  }
  patch.g.setIndex(index);
  return function sew(floor) {
    for (let i = 0; i < marks.length; i++) {
      const { u, v, out } = marks[i], g = on(u, v, out, p, n);
      patch.p.setXYZ(i, p.x, max(p.y, floor + .00014), p.z);
      patch.n.setXYZ(i, n.x, n.y, n.z);
      patch.c.setXYZ(i, g, g, g);
    }
    patch.p.needsUpdate = patch.n.needsUpdate = patch.c.needsUpdate = true;
  };
}

export async function makeSack() {
  const [cloth, six] = await Promise.all([canvas(), patterns ??= load()]);
  const object = new Group(), at = new Float32Array(N * 3);
  const rows = new Float32Array(V * 2), weights = new Float32Array(6);
  const radii = new Float32Array(U), v = new Vector3();

  const { part, make } = sackBatch();
  const panel = surface(part, at), patch = darn(part, panel.on);
  const stitch = buttonholes(part, at, panel);
  const trim = binding(part, at), draw = drawcord(part);
  const strap = sling(part), bed = lining(part), belt = carrier();

  const batch = make(cloth, object);
  function wear(pose) {
    strap.wear(pose);
    batch.shoulder();
  }

  // at is the centre of the mouth, in world metres. full is the occupied
  // fraction. The weight load is independent of it. The held shape can
  // push the cloth from inside without moving any packed item.
  function update({ open, full, at: o, yaw, lean = null, floor, inside, strap: over,
    grow = 1, wide = 0, deep = 0, lay = null, lies = 0, dt = 1 / 60,
    inspection: frame = null, load = 0 }) {
    const closed = 1 - open, empty = 1 - full;
    weights[0] = closed * empty * (1 - lies);
    weights[1] = open * empty * (1 - lies);
    weights[2] = closed * full * (1 - lies);
    weights[3] = open * full * (1 - lies);
    weights[4] = lies * empty;
    weights[5] = lies * full;
    fitRows(rows, open, grow, wide, deep, lies);
    const spreadBy = frame?.spread ?? 0, lift = frame?.lift ?? 0;
    const seat = frame ? max(0, frame.cradle - spreadBy) * frame.support : 0;
    const base = frame ? floor + (frame.centre.y - floor) * lift : floor;
    const c = cos(yaw), s = sin(yaw), bodyC = cos(yaw - CUT), bodyS = sin(yaw - CUT);
    // The suspension point belongs to the arms. Below that point the empty
    // canvas folds back against the thigh. Wide, laden haunches need room.
    const free = over[0] ? (1 - ease(open, .01, .6)) * (1 - lift) * (1 - lies) : 0;
    const side = -.0023 * free * (1 + full);
    const back = .0021 * free;
    const touch = belt.near && spreadBy < 1;
    const tilt = lean ? .5 * (lean.x * lean.x + lean.z * lean.z) : 0;
    const drag = .045 * min(1, max(0, load)) * (1 - lies);
    for (let j = 0; j < V; j++) {
      const waist = shoulder[j], end = fall[j], reach = spreadBy + seat * supported[j];
      const toward = side * (.33 * waist + .67 * end);
      const rear = back * (.57 * waist + .43 * end);
      const biasX = bodyC * toward + bodyS * rear, biasZ = bodyC * rear - bodyS * toward;
      const biasY = .0024 * free * end * empty;
      const more = rows[2 * j], longer = rows[2 * j + 1];
      for (let i = j * U * 3; i < (j + 1) * U * 3; i += 3) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < 6; k++) {
          const w = weights[k];
          if (w <= 0) continue;
          const q = six[k];
          x += w * q[i];
          y += w * q[i + 1];
          z += w * q[i + 2];
        }
        x *= more;
        z *= more;
        y *= longer;
        y += min(0, y) * drag;
        v.set(c * x + s * z, y, c * z - s * x);
        if (lay) v.applyQuaternion(lay);
        if (lean) {
          const far = max(0, -v.y);
          v.x += far * lean.x;
          v.z += far * lean.z;
          v.y += far * tilt;
        }
        v.x += biasX + o.x;
        v.y += biasY + o.y;
        v.z += biasZ + o.z;
        if (frame) {
          const { anchor, centre, c, s } = frame;
          const u = spread[i], h = spread[i + 1], w = spread[i + 2];
          v.x += (anchor.x - o.x) * lift;
          v.y += (anchor.y - o.y) * lift;
          v.z += (anchor.z - o.z) * lift;
          const k = i / 3, station = k % U, height = h * (1 - frame.drop / .086);
          const under = j < 12 ? cuff[k] * ((station < 46 ? frame.underR : frame.underL) || 0) : 0;
          const over = frame.parcel.top[station] - height + under;
          const full = seat && j <= NECK + 2 ? ease(over, -.017, -.002) : 0;
          const openSide = spreadBy + seat * max(tension[k], full);
          const pressure = max(0, frame.parcel.radius[station] * room[k] - 1);
          // A very broad wheel puts the wrists outside the two
          // supports. As the sleeves bear down, the roll gives sideways.
          const size = 1 + puff[j] * pressure * frame.support
            + (under ? frame.outside * under * 36 : 0);
          v.x += (centre.x + (c * u + s * w) * size - v.x) * openSide;
          v.y += (centre.y + height - under - v.y) * reach;
          v.z += (centre.z + (c * w - s * u) * size - v.z) * openSide;
        }
        if (inside && spreadBy < 1) {
          v.applyMatrix4(inside.toShape);
          inside.shape.push(v, .0014, inside.k * (1 - spreadBy));
          v.applyMatrix4(inside.toWorld);
        }
        if (v.y < base + .001) v.y = max(base + .00025, base + .001 + .015 * (v.y - base - .001));
        if (touch) belt.press(v);
        v.toArray(at, i);
      }
    }
    const opened = open + closed * spreadBy;
    for (let i = 0; i < U; i++) radii[i] = .00111 + .00083 * opened + .00008 * sin(i * 1.7) * sin(i * .61);
    if (frame) {
      pinch(at, frame, "L", radii);
      pinch(at, frame, "R", radii);
    }
    panel.publish();
    stitch(opened);
    bed(at, frame);
    patch(base);
    trim(opened, radii, panel, base);
    draw(at, opened, base, dt, panel.on);
    strap.place(over, frame, base, load, panel.on, opened, bodyC, bodyS);
    batch.publish(at);
  }

  // A smoothly sampled position along the unrolled cut. Keep the same
  // winding, seam and three-station average as the arm solver.
  function hem(a, out) {
    const x = ((-a / (2 * PI)) % 1 + 1) * U, i = x | 0, f = x - i;
    out.set(0, 0, 0);
    for (let d = -3; d <= 3; d += 3) {
      const k = ((i + d + U) % U) * 3, j = (k + 3) % (3 * U);
      out.x += at[k] * (1 - f) + at[j] * f;
      out.y += at[k + 1] * (1 - f) + at[j + 1] * f;
      out.z += at[k + 2] * (1 - f) + at[j + 2] * f;
    }
    return out.multiplyScalar(1 / 3);
  }
  return {
    object, wear, update, hem, fit: belt.fit, grip: strap.grip,
    binding(i, out) { return out.fromArray(at, 3 * i); },
  };
}
