// The bind pose is authored in metres. Distance in the gait is expressed
// in terms of the leg, with a separate clock for the audible steps.
import { Vector3 } from "three";
import { AT } from "./rest.js";

export const { PI, sin, cos, abs, atan2, exp, sqrt, hypot, min, max } = Math;
export const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const wrap = a => atan2(sin(a), cos(a));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (x, to, rate, dt) => to + (x - to) * exp(-rate * dt);
export const approach = (x, to, speed, dt) => x + clamp(to - x, -speed * dt, speed * dt);
export const radians = PI / 180;
export const bind = Object.fromEntries(Object.entries(AT).map(([k, p]) => [k, new Vector3(...p)]));
export const delta = (a, b) => bind[b].clone().sub(bind[a]);
export const thigh = bind.thigh_R.distanceTo(bind.shin_R);
export const shank = bind.shin_R.distanceTo(bind.foot_R);
export const leg = thigh + shank;
export const soleSide = side => side < 0 ? "L" : "R";

// Motion study sliders. These are visual controls. Noise, speed, position,
// step intervals and item timings are always authoritative in the game.
export const thiefMotion = {
  track: [1, 0.8, 1.24],
  heel: [1, 0.72, 1.25],
  clearance: [1, 0.65, 1.36],
  swingLead: [1, 0, 1.7],
  transfer: [1, 0.5, 1.5],
  rotation: [1, 0.4, 1.4],
  absorption: [1, 0.45, 1.4],
  burden: [1, 0, 1.3],
  fold: [1, 0.78, 1.068],
  freeArm: [1, 0.32, 1.35],
  scapula: [1, 0.25, 1.24],
};

export function thiefPlan(values = {}) {
  const result = {};
  for (const [name, [initial, lo, hi]] of Object.entries(thiefMotion))
    result[name] = Number.isFinite(values[name]) ? clamp(values[name], lo, hi) : initial;
  return result;
}

export function sackLoad(p) {
  return clamp(Number.isFinite(p.motionLoad) ? p.motionLoad : Number.isFinite(p.load) ? p.load : 0);
}
export function carriedLoad(p) {
  const w = p.carrying?.weight;
  return clamp(sackLoad(p) + (Number.isFinite(w) ? w : 0));
}

// These distances are part of the house's step and noise contract. The
// player sign points to the NEXT foot. A change marks the opposite foot.
export const stepLength = (run, heavy, low) => heavy ? 0.055 : run ? 0.15 : 0.085 - 0.03 * clamp(low);
