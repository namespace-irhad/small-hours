import { Vector3 } from "three";
import { clamp, heavy, max, mix, smooth } from "./motion.js";

// At the table a target may change levels midway through the movement.
// Clear the edge with the palm and forearm. The lock and time of the slap
// are still entirely determined by the rules.
export function tableEdge(s) {
  const guard = heavy(), from = new Vector3(), p = s.target;
  let last = null, before = 0;
  function reset() {
    guard.reset();
    last = null;
    before = 0;
    s.edge = 0;
    s.falling = 0;
    from.copy(s.palm);
  }
  function update(dt, action, arm, previous) {
    const early = action === "raise" || action === "hover";
    const near = !s.carry && action && s.k < 0 && arm.goal?.z > -1.15 && arm.goal?.z < 0.65;
    // A long frame can interpolate the previous 0.5 s hover timer into
    // the start of the strike. Do not let that send the hand back up.
    let t = arm?.t ?? 0;
    if (action === "strike" && last !== "strike") {
      from.copy(previous);
      if (last === "hover") t = clamp(t, 0, max(0, before + dt - 0.5 + 1 / 120));
    } else if (action === "strike") t = clamp(t, before, before + dt + 1 / 120);
    before = t;
    last = action;
    const lip = near && early && arm.goal.y > 0.72 ? smooth(-0.85, -0.71, arm.goal.x) : 0;
    const sweep = near && action === "grope" ? 0.63 * smooth(0.12, 0.39, arm.t) * smooth(0.89, 0.54, arm.t) : 0;
    const dropping = near && action === "strike" && arm.from.y > 0.98 && arm.lock.y < 0.72;
    const guardDrop = dropping ? smooth(0.24, 0.105, t) : 0;
    s.edge = guard.go(max(lip, sweep, guardDrop), 0.11, dt);
    s.falling = 0;
    if (!near) return;
    const h = arm.goal;
    if (early && h.y < 0.67) {
      // He comes above the lip first, even if the thief heads underneath.
      const rise = smooth(-0.4, -0.58, h.x), over = smooth(-0.54, -0.76, h.x);
      p.y = mix(p.y, max(p.y, 0.57 + smooth(-0.28, -0.59, p.x) * (0.35 + 0.11 * over)), rise);
      p.x = mix(p.x, max(-0.46, p.x), rise * smooth(1.02, 0.87, p.y));
    }
    if (early && s.edge > 0) {
      // At a ledge keep the palm lower and outside the corner. If the
      // quarry steps off he has only 270 ms to move an entire arm length.
      const ready = s.edge * (action === "raise" ? smooth(0.29, 0.7, t) : 1);
      p.x = mix(p.x, -0.485, ready);
      p.y = mix(p.y, 0.92, ready);
    }
    if (action === "strike") {
      const u = clamp(t / 0.27), onTop = arm.lock.y > 0.72;
      if (onTop && arm.from.y < 0.7) p.y = mix(arm.lock.y + 0.045, 1.03, smooth(0.26, 0.055, t));
      if (arm.from.y > 0.98) {
        if (onTop) {
          const lag = 1 - smooth(0, 1, u);
          p.x += (from.x - arm.from.x) * lag;
          p.y += (from.y - arm.from.y) * lag;
        } else {
          // Leave the board before dropping down, then come in underneath
          // it. Nearly constant velocity after the first 32 milliseconds.
          const drop = (u < 0.12 ? u * u / 0.24 : u - 0.06) / 0.94;
          p.x = mix(mix(from.x, -0.45, smooth(0, 0.32, u)), arm.lock.x, smooth(0.55, 1, u));
          p.y = mix(from.y, arm.lock.y + 0.045, drop + 0.145 * drop * drop * (1 - drop));
          s.falling = smooth(0.36, 0.87, u);
        }
      }
    }
    if (action === "grope") {
      const escape = smooth(0.08, 0.414, t);
      p.x = mix(p.x, mix(arm.lock.x, max(-0.4, p.x), escape), smooth(0.94, 0.62, t));
      p.y = mix(p.y, 0.865 + 0.13 * Math.sin(escape * Math.PI), smooth(0.72, 0.45, t));
    }
    if (action === "return" && p.y > 0.28) {
      p.x = max(p.x, -0.89 + 0.52 * smooth(0.24, 0.57, p.y));
    }
  }
  return { reset, update };
}
