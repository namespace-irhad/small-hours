// Arm swing follows the planted foot. The left hand may take the
// weight at the lip of the sack, then travel with it as it is lowered.
import { Vector3 } from "three";
import { PI, clamp, cos, damp, max, mix, sin, smooth } from "../figure/motion.js";

export function bearing() {
  const lip = new Vector3(), local = new Vector3(), hem = new Vector3(), last = new Vector3();
  const move = { wave: 0, wrist: 0, low: 0, fast: 0, hold: 0, lower: 0,
    release: 0, side: 0, up: 0, anchor: lip, has: false };
  let fresh = true;

  function update(dt, rig, body, load, speed, pace) {
    const gait = rig?.gait, frame = rig?.balance;
    const active = frame?.walking ?? clamp(speed / 0.21);
    const swing = gait ? gait.lead * cos(PI * gait.phase - 0.22) : sin(pace);
    const run = gait?.quick ?? smooth(0.28, 0.53, speed);
    move.wave = damp(move.wave, swing * active * (rig?.plan.freeArm ?? 1), 25 + 9 * run, dt);
    move.wrist = damp(move.wrist, move.wave, 19 + 5 * run, dt);
    move.fast = run * active;
    move.low = clamp(body.low ?? 0);
    move.up = frame ? frame.sink * 0.6 : 0;
    move.side = frame ? frame.weight * 0.0022 : 0;
    move.lower = body.slip ?? 0;
    if (move.has && !body.hasSack) move.release = 1;
    move.has = body.hasSack;
    if (move.has) move.release = 0;
    else move.release = max(0, move.release - dt / 0.36);
    const hook = move.has ? max(smooth(0.12, 0.59, load), smooth(0, 0.36, move.lower)) : 0;
    move.hold = fresh ? hook : damp(move.hold, hook, move.has ? 14 : 7, dt);
    fresh = false;
    return move;
  }

  // Target the inner arc of the drawn-up neck. Lift the wrist as
  // pressure comes off. The player sees the caught fold between thumb
  // and knuckles even when the remaining bag is hanging out of view.
  function grasp(hand, grip, bag, back) {
    if (move.has) {
      bag.hem(-1.97, lip);
      local.copy(lip).applyMatrix4(back);
      last.copy(local);
    } else local.copy(last);
    const released = smooth(0.61, 0.96, move.lower);
    hem.copy(hand.palm).addScaledVector(hand.f, 0.0035).addScaledVector(hand.down, 0.0004);
    grip.p.copy(local).sub(hem.applyQuaternion(grip.q));
    grip.p.y += released * 0.011;
    grip.p.z += released * 0.006;
    return move.has ? clamp(move.hold) : smooth(0, 1, move.release);
  }

  function lower(at, feet) {
    if (!move.lower) return;
    const u = smooth(0.105, 1.02, move.lower);
    at.x = mix(at.x, -0.023, u) - 0.019 * sin(PI * u);
    at.z = mix(at.z, 0.048, u);
    at.y = mix(at.y, feet + mix(0.061, 0.047, move.low), u) + 0.005 * sin(PI * u);
  }
  function strap(rig, body, x, y, z) {
    // The standalone cord stops behind the shoulder. Both that end
    // and the route over the ribs belong to the shirt as he folds.
    const pt = new Vector3().setFromMatrixPosition(body);
    if (!rig || pt.distanceToSquared(rig.at.chest) > 0.045)
      return pt.set(x, y, z).multiplyScalar(0.01).applyMatrix4(body);
    const first = x > 2;
    return pt.set(first ? 0.015 : x * 0.01,
      first ? 0.031 : 0.06182 + y * 0.01,
      first ? 0.001 : z * 0.01 - 0.009)
      .applyQuaternion(rig.q.chest).add(rig.at.chest);
  }
  return { move, update, grasp, lower, strap };
}
