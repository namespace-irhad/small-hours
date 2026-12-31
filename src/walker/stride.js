// Lengths measured in the walker GLB, not the 20 cm player's units. The
// envelope controls may be copied from the motion studio into loadWalker.
import { abs, clamp, cos, max, min, sin, smooth, wrap } from "./maths.js";

export const walkControls = {
  step: ["Step period", 0.84, 1.1, 1],
  width: ["Track width", 0.9, 1.25, 1],
  lift: ["Swing clearance", 0.7, 1.35, 1],
  kneeLead: ["Hip drive", 0, 1.45, 1],
  roll: ["Heel release", 0.65, 1.1, 1],
  transfer: ["Lateral transfer", 0.72, 1.2, 1],
  yield: ["Loading dip", 0, 1.5, 1],
  lean: ["Walking lean", 0.65, 1.3, 1],
  steady: ["Head stabilization", 0, 1.3, 1],
  damping: ["Lantern drag (1/s)", 1.25, 5.5, 2.35],
  carry: ["Lamp height (m)", -0.06, 0.08, 0],
  armLag: ["Arm follow-through", 0.7, 1.45, 1],
  ear: ["Listening angle (°)", 52, 84, 76],
  incline: ["Ear tilt", 0.45, 1.24, 1],
  hearTime: ["Time to attend", 0.8, 1.25, 1],
};

export function stridePlan(leg, options = {}) {
  const controls = {};
  for (const [key, [, low, high, initial]] of Object.entries(walkControls)) {
    controls[key] = Number.isFinite(options[key]) ? clamp(options[key], low, high) : initial;
  }
  // Step = speed × period. At this leg length, a steady patrol advances
  // 0.40 legs per step. A hurried step spans about 0.50, with no flight.
  const length = leg ? leg.l1 + leg.l2 : 1.06043;
  const time = Math.sqrt(length / 1.06043) * controls.step;
  return {
    ...controls, length, time, ball: length * 0.16,
    walking: length * 0.126 * controls.width, resting: length * 0.152 * controls.width,
  };
}

// Bottom of the bare sole and the wrap in bind pose (z relative to the ball,
// y above the original floor). Only the lower convex outline can touch down.
// Roll around the heel on arrival. Use the ball as the heel comes up.
const bare = [[-0.09112, 0.00652], [0.25884, 0.00726], [0.26374, 0.00781],
  [0.27937, 0.00998], [0.29618, 0.01350], [0.30593, 0.01585]];
const wrapFoot = [[-0.01946, 0.00194], [0.28896, 0.00415], [0.29479, 0.00443], [0.29818, 0.00467]];
export function heelPin(side) {
  const [z, y] = side < 0 ? bare[1] : wrapFoot[2];
  return { z, y };
}
export function soleDrop(side, pitch, heel) {
  if (pitch >= 0) return side < 0 ? 0.00635 : 0.00168;
  const profile = side < 0 ? bare : wrapFoot, s = sin(pitch), c = cos(pitch);
  let low = Infinity;
  for (const [z, y] of profile) low = min(low, heel.y + (y - heel.y) * c + (z - heel.z) * s);
  return low - 0.00018;
}

// Both heels are much closer to the centre line than the balls. In a turn
// the heel of the trailing foot can pass through the supporting ankle even
// if the planned footprints are separate. Sweep the whole foot in plan view.
// Each row is z from the ball, medial offset, half-width in metres.
const outline = [
  [-0.076, 0.012, 0.068], [0.016, 0.004, 0.081], [0.126, 0.011, 0.073],
  [0.231, 0.021, 0.063], [0.298, 0.023, 0.054],
];

export function passOutside(foot, other, side, gain = 1) {
  // The separating axis follows the two feet, so a curved path never
  // reprojects the old plant in the new heading of the pelvis.
  const half = 0.5 * wrap(foot.yaw - other.yaw);
  const angle = other.yaw + half, c = cos(angle), s = sin(angle);
  const u = cos(half), v = sin(half) * side;
  const dx = foot.x - other.x, dz = foot.z - other.z;
  const across = side * (dx * c - dz * s), along = dx * s + dz * c;
  if (abs(along) > 0.63 || across > 0.66) return;
  let move = 0;
  for (const [z, inset, width] of outline) for (const [otherZ, otherInset, otherWidth] of outline) {
    const r = width + otherWidth + 0.008;
    const forward = abs(along + (z - otherZ) * u + (inset - otherInset) * v) / r;
    if (forward >= 1.55) continue;
    const lateral = across + (z + otherZ) * v - (inset + otherInset) * u;
    const need = r * Math.sqrt(max(0.2, 1 - 0.8 * forward * forward));
    move = max(move, (need - lateral) * smooth(1.55, 1, forward));
  }
  foot.x += side * c * move * gain;
  foot.z -= side * s * move * gain;
}
