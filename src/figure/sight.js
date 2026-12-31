// In a floor reach the camera can end up inside the shirt. Follow just
// enough of the advance to see over it, after world-space posing. The
// offset never changes the aim, rules input or position of a hand.
import { Vector3 } from "three";
import { Y, bind, clamp, cos, min, mix, sin, smooth } from "./motion.js";

const rest = bind.head.clone().sub(new Vector3(0, 0.172, 0));
const v = () => new Vector3();
const ease = (from, to, x) => {
  const u = clamp((x - from) / (to - from));
  return u * u * u * (10 + u * (6 * u - 15));
};

export function sight() {
  const shift = v(), velocity = v(), correction = v(), aim = v(), test = v();
  function reset() {
    shift.set(0, 0, 0);
    velocity.set(0, 0, 0);
    correction.set(0, 0, 0);
  }

  // Clip the intended travel first. Recheck the result for the case
  // of a moving head meeting a new edge before the spring can stop.
  function clear(seen, by, surface) {
    const distance = by.length(), samples = Math.ceil(distance / 0.005);
    for (let i = 1; i <= samples; ++i) {
      test.copy(seen).addScaledVector(by, i / samples);
      const floor = surface.ground(test.x, test.z, test.y - 0.027);
      if (floor == null || floor > test.y - 0.009) {
        return by.multiplyScalar((i - 1) / samples);
      }
    }
    return by;
  }
  function update(dt, game, pose, seen, pitch, yaw, surface) {
    const p = game.player, w = pose.work;
    if (game.mode !== "play") return reset();
    const a = p.act;
    if ((a || p.carrying) && p.grounded && w.by > 0) {
      aim.copy(rest).applyQuaternion(pose.q.head).negate().add(pose.at.head).sub(seen)
        .applyAxisAngle(Y, -yaw);
      let forward = clamp(-aim.z + 0.004, 0, 0.035 - 0.021 * w.carry);
      let on = smooth(0, 0.8, w.by);
      if (a?.kind === "loot") {
        // At the longest reach the leading shoulder has to be well
        // beyond his knee. Keep the rim in view until the wrist lifts.
        const { from, t } = a, low = game.body.low;
        const distance = (p.x - from.x) * sin(yaw) + (p.z - from.z) * cos(yaw);
        const approach = 0.0195 - 0.012 * low + 0.78 * clamp(distance - 0.069, 0, 0.048);
        const stow = mix(0.022, 0.032, low);
        forward = min(mix(approach, stow, ease(0.45, 0.672, t)), clamp(-aim.z + 0.006, 0, 0.056));
        on = ease(0, 0.21, t) * ease(1, 0.75, t);
      }
      aim.set(clamp(aim.x * 0.52, -0.009, 0.009), clamp(aim.y * 0.17, -0.009, 0.007), -forward)
        .multiplyScalar(on * smooth(0.24, 0.72, -pitch)).applyAxisAngle(Y, yaw);
      clear(seen, aim, surface);
    } else aim.set(0, 0, 0);
    if (shift.lengthSq() + velocity.lengthSq() + aim.lengthSq() < 1e-12) return reset();

    // Critical damping with explicit velocity and acceleration budgets
    // for interruptions. World axes keep quick looks from swinging it.
    const steps = Math.ceil(min(0.1, dt) * 180) || 1, h = min(0.1, dt) / steps;
    const rate = 36;
    for (let i = 0; i < steps; ++i) {
      test.subVectors(aim, shift).multiplyScalar(rate * rate).addScaledVector(velocity, -2 * rate)
        .clampLength(0, 3.8);
      velocity.addScaledVector(test, h).clampLength(0, 0.314);
      shift.addScaledVector(velocity, h);
    }
    clear(seen, correction.copy(shift), surface);
    seen.add(correction);
  }
  return { update, reset, correction };
}
