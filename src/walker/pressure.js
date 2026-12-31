// Two real contact surfaces for the right hand. The inverted glass has
// a shallow hollow in its base. The thumb lifts clear first, the fingers
// unroll over the rim, then their pads bear on the flat wood.
// Each row is MCP / PIP / DIP curl, spread, and thumb opposition, radians.
import { PI, clamp, max, mix, sin, smooth } from "./maths.js";

export const glass = [
  [-0.010, -0.020, -0.026, 0.12202, 0.60884],
  [0.35631, 0.01350, 0.008, 0.06684, 0],
  [0.05707, 0.01350, 0.008, 0.01910, 0],
  [0.03004, 0.01350, 0.008, -0.02864, 0],
  [-0.08555, 0.027, 0.016, -0.07539, 0],
];
export const board = [
  [-0.05, -0.1, -0.13, 0.14582, 0.55379],
  [-0.48556, -0.2727, -0.1616, 0.08524, 0],
  [-0.47374, -0.27, -0.16, 0.0243, 0],
  [-0.44023, -0.2565, -0.152, -0.03608, 0],
  [-0.51729, -0.23625, -0.14, -0.09474, 0],
];

const height = 1.1095; // glass base including night.js's grip offset
const across = Math.hypot(0.07, 0.275); // distance to the tabletop brace

export function propPressure() {
  let from = null, onGlass = false, lowering = false, clock = 0;
  const rest = { weight: 0, extend: 0, roll: 0, pitch: 0, moving: false };
  const point = { x: 0, y: 0, z: 0 };
  function reset() {
    from = null;
    clock = rest.weight = rest.extend = 0;
    rest.moving = lowering = false;
  }

  // night.body reads the previous surface, then night.update lowers it.
  // Recover the phase of the descent from its height. Advance through the
  // next frame including the small bounce on the rim. This works through
  // a hitch, when simply extrapolating the last velocity can miss by 2 cm.
  function descent(y, dt, cut) {
    const value = clamp((y - height) / 0.46);
    if (!cut && clock < 1.36 && value > 0.0001) {
      const phase = 1 - value ** (1 / 1.15);
      clock = 1.4 * (0.5 + sin(Math.asin(2 * phase - 1) / 3));
    }
    clock += dt;
    if (clock < 1.4) return height + 0.46 * (1 - smooth(0, 1.4, clock)) ** 1.15;
    const t = clock - 1.4;
    return height + 0.006 * max(0, 1 - t / 0.16) * Math.abs(sin(40 * t));
  }
  function sample(dt, mark, cut) {
    if (!mark) return;
    if (!from) {
      from = { x: mark.x, z: mark.z };
      onGlass = mark.y >= height - 0.01;
      lowering = cut && onGlass && Math.abs(mark.y - height) < 0.001;
    }
    if (!lowering || clock > 1.59 || mark.y < height - 0.002) return mark;
    point.x = mark.x;
    point.z = mark.z;
    point.y = descent(mark.y, dt, cut);
    return point;
  }
  function contact(at, weight, target) {
    const x = at.x - from.x, z = at.z - from.z;
    const u = onGlass ? at.y >= height ? 0 : clamp(Math.hypot(x, z) / across) : 1;
    const t = smooth(0, 0.31, u);
    const transport = sin(PI * u) ** 2;
    const lift = 0.05 * (1 - (1 - u) ** 13) * (1 - smooth(0.38, 0.84, u)) + 0.015 * transport;
    // Clear the high side of the jar before starting the descent. The
    // arc rejoins both supplied points with zero positional error in XZ.
    const slide = (1 - (1 - u) ** 2.45) * smooth(0, 0.157, u);
    const along = u > 0.0001 ? slide / u : 1;
    target.set(from.x + along * x, at.y + mix(0.0052, 0.0021, t) + lift, from.z + along * z);
    rest.weight = smooth(0.04, 0.81, weight);
    rest.extend = t;
    rest.pitch = mix(-0.12, -0.13, t);
    rest.roll = -0.145 * transport;
    rest.moving = u > 0 && u < 0.9999;
  }
  return { reset, sample, contact, rest };
}
