// Dish bottom, support arc and shoulder height in metres. His bind
// pose spans 47.38 mm across the shoulders. The 161 mm covered dish
// rules out a hold at the ends of its diameter.
import { Vector3 } from "three";
import { Y, clamp, cos, damp, max, min, mix, sin, smooth } from "./motion.js";

const settings = {
  nuts:  { lift: 0.082, reach: 0.026, fold: 1.14, stand: 0.37, hip: 0.078, base: 0.044, step: 0.042 },
  honey: { lift: 0.084, reach: 0.024, fold: 1.19, stand: 0.36, hip: 0.078, base: 0.043, step: 0.026 },
  pie:   { lift: 0.056, reach: 0.062, fold: 1.05, stand: 0.51, hip: 0.069, base: 0.043, step: 0.036 },
};

export function carrying(plan, w) {
  const l = new Vector3(), r = new Vector3(), at = new Vector3();
  return function support(dt, p, s, task) {
    const a = p.act, t = a?.t ?? 1, vessel = task.vessel;
    const cfg = settings[vessel.name], wide = vessel.name === "pie";
    const upright = 1 - clamp(s.low);
    const drop = vessel.down;
    const follow = (key, goal, rate) => w[key] = damp(w[key], goal, rate, dt);
    at.subVectors(vessel.at, p).applyAxisAngle(Y, -s.yaw);
    l.subVectors(task.left, p).applyAxisAngle(Y, -s.yaw);
    r.subVectors(task.right, p).applyAxisAngle(Y, -s.yaw);
    if (vessel.open) {
      // He was already folding to lift the dish when a longer hold
      // changed his mind. Advance the right shoulder. Keep the left
      // hand low until the lid comes free with the clink.
      const turn = smooth(0, 0.176, t);
      const rise = smooth(0.283, 0.474, t);
      const transfer = smooth(0.327, 0.572, t);
      const back = smooth(0.515, 0.833, t);
      const distant = clamp(at.z + 0.12, -0.02, 0.023);
      if (t < 0.68 && s.speed < 0.012) {
        w.brace = -1;
        w.step = clamp(0.014 - distant, 0.009, 0.035);
        w.stepTime = 0.157;
        w.spread = 0.024;
      }
      follow("support", 0.61 * (1 - turn), 21);
      follow("by", 1 - smooth(0.751, 0.99, t), 31);
      follow("low", 1 - 0.28 * turn - 0.39 * rise, 32);
      follow("pitch", (1.05 - 0.166 * turn - 0.132 * rise - 0.27 * back) * plan.fold, 28);
      follow("height", 0.043 + 0.009 * turn + 0.021 * rise, 35);
      follow("x", clamp(at.x * 0.63, -0.018, 0.018) + (0.0005 + 0.014 * transfer) * turn * (1 - back), 29);
      follow("z", distant + mix(0.009, -0.0113, turn) - 0.002 * rise + 0.023 * back, 33);
      follow("turn", turn * (0.43 - 0.47 * transfer) * (1 - back), 20);
      follow("roll", (0.081 * turn + 0.072 * rise) * (1 - back), 25);
      follow("drag", 0, 22);
      follow("carry", vessel.press, 23);
      follow("chin", 0.004 + 0.004 * rise, 27);
      return w;
    }

    const lead = smooth(0.37, 0.66, t);
    const height = clamp(at.y / cfg.lift);
    const up = min(height, upright);
    // Stand before the dish reaches its full height. Let the weight
    // stay on the flexed legs until both hands are under the rim.
    const open = smooth(-0.06, 0.95, up);
    const low = 1 - open;
    const pitch = mix(cfg.fold, cfg.stand, open) * plan.fold;
    const hip = mix(cfg.base, cfg.hip, open);
    const x = clamp(at.x * 0.62, -0.017, 0.017);

    // Project the two shoulder sockets from the hips. Keep enough
    // horizontal reach in reserve for each hand, especially the low
    // hand under the tilting pot. The collar and elbow solve the
    // remaining error against the real rotation of the torso.
    const waist = pitch * mix(0.57, 0.172, low);
    const shoulder = hip + 0.0074 * cos(waist) + 0.0362 * cos(pitch) - 0.002 * sin(pitch);
    const advance = 0.0074 * sin(waist) + 0.0362 * sin(pitch) + 0.002 * cos(pitch);
    const base = mix(0.039, wide ? 0.046 : 0.044, up);
    let z = base + advance + at.z + cfg.reach;
    if (lead) {
      let reach = 1;
      for (const v of [l, r]) {
        const dx = v.x - x - (v === l ? -0.02369 : 0.02369), dy = v.y - shoulder;
        const len = wide ? 0.055 : 0.0565;
        const depth = Math.sqrt(max(0.000441, len * len - dx * dx - dy * dy));
        reach = min(reach, v.z + advance + depth);
      }
      z = mix(z, min(z, reach - 0.001), lead);
    }

    // Leave room for the tall rim while his chin is still low. Allow
    // the working shoulder to advance the last 4 mm independently.
    if (vessel.name === "honey") z = max(z + 0.0042 * low, at.z + 0.096 - 0.036 * open);

    if (t > 0.054 && s.speed < 0.012) {
      w.brace = vessel.name === "honey" || at.x > 0.023 ? 1 : -1;
      w.step = min(cfg.step, clamp(-at.z - cfg.reach - 0.026, 0.019, 0.047));
      w.stepTime = drop ? 0.17 : 0.216;
      w.spread = wide ? 0.028 : 0.025;
    }
    follow("support", -w.brace * smooth(0, 0.11, t) * smooth(0.41, 0.19, t), 20);
    follow("by", smooth(0, 0.445, t), 34);
    follow("low", low, 31);
    follow("pitch", pitch, 29);
    follow("height", hip, 39);
    follow("x", x, 24);
    follow("z", clamp(z, -0.024, 0.027), 40);
    follow("turn", clamp(-at.x * 3.4, -0.38, 0.38), 20);
    follow("roll", clamp((r.y - l.y) * 2.3, -0.105, 0.105) * lead, 24);
    follow("drag", 0, 22);
    follow("carry", vessel.press, 20);
    // Additional retraction at the collar in a deep fold. The tall pot
    // passes close to the lower jaw as he gets under the low handle.
    const space = vessel.name === "honey" ? 0.0102 : wide ? 0.004 : 0.0018;
    follow("chin", space * (0.35 + 0.65 * low), 27);
    return w;
  };
}
