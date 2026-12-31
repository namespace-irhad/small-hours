import { tableEdge } from "./edge.js";
import { Quaternion } from "three";
import { clamp, drift, heavy, max, min, mix, smooth } from "./motion.js";

// In radians, from the existing hand sculpt. Each row runs from the base
// to the tip, then abduction at the first joint. The first row is the thumb.
// On the board these five pads are 42–44 mm below the palm marker.
const press = [
  [-0.245, -0.10, -0.15, 0.21], [-0.18, -0.17, -0.20, 0.12],
  [-0.203, -0.16, -0.22, 0.04], [-0.18, -0.14, -0.20, -0.05], [-0.13, -0.13, -0.15, -0.14],
];
const extension = [[0.094, 0.04, 0.04], [0.213, 0.106, 0.08]];
const grip = [
  [0.245, 0.31, 0.35, -0.025], [0.34, 0.62, 0.36, 0.045],
  [0.40, 0.69, 0.38, 0], [0.45, 0.71, 0.41, -0.034], [0.41, 0.69, 0.45, -0.062],
];

export function contactPlan(s) {
  const phase = heavy();
  const finger = Array.from({ length: 5 }, (_, k) => ({
    joints: [0, 1, 2].map(j => s.n("f" + (k + 1) + (j + 1))),
    open: heavy(0.35), idle: k * 0.038,
  }));
  const bend = new Quaternion(), digit = new Quaternion();
  const palm = s.target, previous = s.palm.clone(), table = tableEdge(s);
  function reset() {
    phase.reset(); table.reset();
    palm.copy(s.palm);
    s.board = s.resting = s.press = s.carry = s.close = 0;
    s.aim.identity();
    for (const f of finger) f.open.reset();
  }

  // The rules give the centre of the palm. Guide approach and release
  // around the near edge. During the sweep he has to come off the top of
  // the board before he can slip underneath it.
  function mark(dt, m, i) {
    const h = m.hands[s.name], arm = m.arm, busy = arm?.side === i;
    const action = busy && arm.phase;
    s.out.go(h.out ?? 0, 0.11, dt);
    s.open = h.open ?? 0.35;
    s.carry = +(busy && !!m.grabbed);
    previous.copy(palm);
    palm.copy(h);
    const away = palm.distanceTo(s.palm);
    const rest = s.resting = 1 - smooth(0.008, 0.195, away);
    if (action === "raise") palm.y += 0.048 * smooth(0.015, 0.114, away) * smooth(0.32, 0.17, away);
    palm.x += s.k * 0.012 * rest;
    palm.y += (i ? 0.03035 : 0.010) * rest;
    if (action === "return") {
      const clearKnee = smooth(0.43, 1.04, arm.t) * smooth(1.45, 1.04, arm.t);
      palm.y += 0.108 * clearKnee;
      palm.z -= 0.04 * clearKnee;
    }
    palm.z -= 0.009 * rest;
    table.update(dt, action, arm, previous);
    const onTop = s.board = !i && palm.z > -1.22 && palm.z < 0.7
      ? smooth(-0.47, -0.68, palm.x) * smooth(0.74, 0.86, palm.y) : 0;
    const floor = onTop * 0.82;
    const height = palm.y - floor;
    const squeeze = s.squeeze = smooth(0.38, 0.98, phase.go(s.carry ? 1 : 0, 0.16, dt));
    s.press = max(s.falling, smooth(0.35, 0.105, height));
    const blade = action === "strike" || action === "hold" || action === "pat" || action === "grope";
    if (blade && (onTop > 0.995 || onTop < 0.005)) {
      // The last small increment of the rule-driven hand can have been
      // clipped by a range check. Let the pads find the actual surface.
      const stroke = action === "strike" ? smooth(0.231, 0.27, arm.t) : 1;
      const seat = smooth(0.115, 0.064, height) * stroke * (1 - s.falling);
      // The flags directly between his feet have a shallow dip.
      const hollow = smooth(0.19, 0.05, Math.abs(palm.x - 0.22)) * smooth(0.22, 0.08, Math.abs(palm.z + 1.23));
      palm.y = mix(palm.y, floor + (onTop ? 0.046 : (action === "pat" ? 0.0426 + 0.0031 * smooth(0.54, 0.64, -palm.x) : 0.0447) - 0.0052 * hollow), seat);
      if (action === "grope" && !onTop)
        palm.y = mix(palm.y, 0.045 + 0.0018 * Math.sin(arm.t * 5), smooth(0.14, 0.081, height));
    }
    palm.y += 0.027 * squeeze * s.press;
    s.close = smooth(0.069, 0.19, height);
    if (s.carry) {
      const front = smooth(-0.76, -1.16, arm.lock.z);
      palm.z -= 0.026 * front * smooth(0.19, 0.44, height) * smooth(0.92, 0.58, height);
    }
    s.hearth = smooth(-1.176, -1.275, palm.z) * smooth(0.69, 0.29, palm.y)
      * smooth(-0.8, -0.56, palm.x) * smooth(1.38, 1.16, palm.x);
    // The pads can start to gather around the thief at floor level. The
    // fist can finish closing only once it has enough room underneath.
    for (let k = 0; k < 5; k++) finger[k].open.go(s.open, 0.076 + 0.019 * k, dt);
  }
  function curl(time, tension, plan, set) {
    const active = 1 - s.resting;
    for (let k = 0; k < 5; k++) {
      const f = finger[k], thumb = k === 0, open = clamp(f.open.x);
      const allowed = min(1, s.close + 0.09 * s.squeeze);
      const shut = allowed * smooth(0.94, 0.12, open);
      const idle = 0.018 * drift(time, 3 * k + s.k) + tension * 0.045;
      const free = (1 - s.press) * active * (1 - shut);
      const arch = s.resting * (thumb ? -0.066 + idle * 0.35 : idle + f.idle * 0.18);
      const spread = mix(press[k][3] * plan.spread, grip[k][3], shut) * active;
      digit.copy(s.aim);
      for (let j = 0; j < 3; j++) {
        const extend = extension[thumb ? 0 : 1][j];
        const curve = mix(press[k][j] - s.arch * extend, grip[k][j], shut) * active;
        const relax = free * (0.054 + 0.025 * Math.sin(time * 3.8 - k * 0.7)) * (thumb ? 0.7 : 1);
        digit.multiply(bend.setFromAxisAngle(s.curl[k], curve + arch + relax));
        if (!j) digit.multiply(bend.setFromAxisAngle(s.rest.down, spread * s.k));
        set(f.joints[j], digit);
      }
    }
  }
  return { reset, mark, curl };
}
