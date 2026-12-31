// The right hand works in two phases. The palm covers a point on the
// floor while the knuckles arch. Only once the prize clears the floor can
// the long fingers wrap under it. Angles are offsets from the actual GLB,
// where the fingers already have some resting flexion.
import { Quaternion } from "three";
import { PI, X, clamp, drift, mix, sin, smooth } from "./maths.js";
import { glass, board } from "./pressure.js";
import { brace } from "./reach.js";

// Five positions along that arch, from flat to bearing on the pads.
// First column turns the thumb at the saddle, the others extend the
// four knuckles. Interpolate between measured contact poses.
const arch = [
  [0.2873, -0.3315, -0.3189, -0.2528, -0.2681],
  [0.2986, -0.3884, -0.3840, -0.3032, -0.3062],
  [0.3080, -0.4389, -0.4431, -0.3468, -0.3282],
  [0.3135, -0.4776, -0.4927, -0.3716, -0.3174],
  [0.3138, -0.4966, -0.5251, -0.3585, -0.2384],
];
const pad = [0.515, 0.53, 0.53, 0.57, 0.60];
const fist = [0, 1.05, 1.045, 1, 0.97];
const thumb = [0.13, 0.37, 0.85, -0.19, 0.10];
const bend = [[0.25, 0.50, 0.65], [1, 1.35, 0.8]];

function close(a, k, curl, spread = 1, oppose = 0) {
  const by = bend[k ? 1 : 0];
  for (let j = 0; j < 3; j++) a[j] = (curl - 0.22) * by[j];
  a[3] = -(k - 2.4) * 0.1 * (1 - curl) * spread;
  a[4] = oppose;
  return a;
}

function contact(k, grip) {
  const p = grip * (arch.length - 1), i = Math.min(Math.floor(p), arch.length - 2);
  return mix(arch[i][k], arch[i + 1][k], p - i);
}

function between(a, b, u) {
  for (let i = 0; i < 5; i++) a[i] = mix(a[i], b[i], u);
  return a;
}

export function makeFingers(arm, palm) {
  const axis = X.clone().applyQuaternion(palm);
  const angle = [], bearing = [], closed = [], up = [], extra = new Quaternion();
  const turns = arm.curl.map(() => [new Quaternion(), new Quaternion(), new Quaternion()]);
  function pose(g, it, dt, lag) {
    const stage = smooth(0.12, 0.94, g.support);
    const reaching = smooth(0.06, 0.83, g.reach);
    const grip = clamp(it.grip), lift = smooth(0.105, 0.25, it.reach.y);
    for (let k = 0; k < 5; k++) {
      const shut = arm.fingers[k].go(g.shut, (0.15 + 0.033 * k) * lag, dt);
      const rest = (0.045 * drift(it.time * 1.1, k * 2) + 0.015 * k) * (1 - g.plant);
      close(angle, k, mix(shut + rest, brace.curls[k], stage), g.spread, g.thumb);
      if (g.pressure.weight) {
        // The thumb lifts off the glass slightly ahead of the fingers.
        const t = g.pressure.extend;
        const eased = k ? t : t * (2 - t);
        for (let i = 0; i < 5; i++) bearing[i] = mix(glass[k][i], board[k][i], eased);
        between(angle, bearing, g.pressure.weight);
      }
      if (reaching) {
        close(bearing, k, pad[k] * grip, 0.72);
        bearing[k ? 0 : 4] = contact(k, grip);
        if (!k) bearing[3] = 0.1728 - 0.248 * grip;
        close(up, k, 0.12, 0.82, 0.14);
        between(up, k ? close(closed, k, fist[k]) : thumb, grip);
        between(bearing, up, lift);
        // Move the thumb out around the index before crossing it.
        if (!k) bearing[3] -= 0.185 * sin(PI * lift) * grip + 0.135 * sin(PI * grip) * lift;
        between(angle, bearing, reaching);
      }
      for (let j = 0; j < 3; j++) turns[k][j].setFromAxisAngle(arm.curl[k], angle[j]);
      const base = turns[k][0];
      base.multiply(extra.setFromAxisAngle(arm.down, angle[3]));
      if (!k) base.multiply(extra.setFromAxisAngle(axis, angle[4]));
    }
    return turns;
  }
  return pose;
}
