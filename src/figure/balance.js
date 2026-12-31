// Pelvis first. Feet constrain the vertical excursion, the upper body
// counter-turns and the independently aimed head stays at the player's eye.
import { Quaternion, Vector3 } from "three";
import { PI, X, Y, Z, bind, clamp, cos, damp, delta, leg, max,
  min, mix, sin, smooth, wrap } from "./motion.js";

const upper = delta("waist", "chest"), lower = delta("hips", "waist");
const cervical = delta("chest", "neck"), skull = delta("neck", "head").normalize();
// 43.40 mm sternum to collar, 14.52 mm collar to skull. The
// intermediate cervical bend shortens the arc slightly in a fold.
const headSpan = 0.97 * delta("chest", "head").length();
const shoulder = new Vector3(0, 0.133, 0.009).sub(bind.chest);
const standing = new Vector3(0, 0.172, 0);
const face = bind.head.clone().sub(standing);
export const shoulderRest = new Vector3(0, -0.039, 0.009);

export function balance(at, q, gait, legs, rests, plan) {
  const base = new Quaternion(), turn = new Quaternion(), bend = new Quaternion();
  const point = new Vector3(), axis = new Vector3(), neck = new Vector3(), tuck = new Vector3();
  const state = {
    depth: 0, lean: 0, sink: 0, walking: 0, load: 0, burden: 0, twist: 0,
    slope: 0, weight: 0, chest: 0, drop: 0, climb: 0, crown: 0, support: 0,
  };
  const crown = new Vector3();
  let placed = false;
  function reset() {
    for (const key in state) state[key] = 0;
    tuck.set(0, 0, 0);
    placed = false;
  }
  function link(name, yaw, lean, roll) {
    q[name].setFromAxisAngle(Y, yaw).multiply(bend.setFromAxisAngle(X, -lean)).multiply(turn.setFromAxisAngle(Z, roll));
  }
  function update(dt, p, eye, seen, heading, head, r, s) {
    const step = (key, value, rate) => state[key] = placed ? damp(state[key], value, rate, dt) : value;
    const floor = p.y, low = clamp((0.172 - (eye.y - floor)) / 0.088);
    const w = s.work, by = w.by * (1 - r);
    const climbing = step("climb", s.climb ? 1 : 0, 24);
    const down = step("depth", s.climb ? 0 : mix(low, w.low, by), 19) * (1 - r);
    const bag = step("load", s.sack * plan.burden, 5.5) * (1 - r);
    const load = step("burden", s.load * plan.burden, 7) * (1 - r);
    const walk = step("walking", gait.moving ? smooth(0.012, 0.095, p.speed) : 0, 12) * (1 - r);
    const run = gait.quick, u = gait.phase, sign = -gait.lead;
    const beat = walk * gait.weight, fast = run * walk;
    // Move across the support foot. The chest resists the hip turn a
    // fraction later. Both rotations shrink as he steadies a full sack.
    const transfer = step("weight", sign * beat, 22) * plan.transfer;
    const direction = 1 - 2 * gait.back;
    const wind = sign * direction * cos(PI * u) * walk * plan.rotation * (1 - 0.32 * load);
    const twist = step("twist", (0.138 + 0.077 * run) * wind, 24);
    const counter = step("chest", -0.76 * twist, 20);
    const twistYaw = wrap(gait.hips - heading);
    const attack = gait.stopping * walk;
    const lowLean = 1.221 + 0.095 * run;
    const ordinary = mix(0.082 + 0.064 * walk + 0.166 * fast - 0.16 * attack, lowLean, down);
    const lean = step("lean", mix(ordinary, w.pitch, by), 21 + 19 * by);
    const slope = step("slope", -0.111 * bag + 0.031 * transfer + by * w.roll, 12);
    const yieldTo = (0.075 + 0.013 * load) * transfer;
    const sway = -0.064 * gait.spin * walk * (1 - 0.55 * down);
    const breathe = 0.007 * sin(s.clock * 1.9) * (1 - r);
    base.setFromAxisAngle(Y, heading);
    link("hips", heading + twistYaw + twist, lean * mix(0.57, 0.172, down) - 0.045 * climbing, yieldTo);
    link("waist", heading + twistYaw * 0.58 + 0.32 * twist + by * w.turn * 0.46, 0.95 * lean, 0.53 * slope + 0.28 * yieldTo + 0.35 * sway);
    link("chest", heading + twistYaw * 0.18 + counter + by * w.turn, lean + breathe, slope - 0.26 * yieldTo + 0.5 * sway);

    // In a walk he vaults over one foot. A run compresses in stance
    // and rises in flight. The frequency is inherited from distance.
    const bounce = walk * (0.5 - 0.5 * cos(2 * PI * u));
    const stride = mix(-0.003 + 0.0056 * bounce, -0.0068 + 0.0051 * cos(2 * PI * (u + 0.15)), run);
    const landing = 1 - smooth(0, 0.112, min(gait.feet[0].since, gait.feet[1].since));
    const weight = load * (0.0017 + landing * 0.001) * plan.absorption * (1 - 0.4 * down);
    const ride = mix(0.0856 + walk * stride, 0.0445 + 0.005 * fast + 0.002 * bounce, down);
    const height = mix(ride, w.height + 0.67 * walk * stride, by);
    const settle = step("sink", -landing * (0.0016 + 0.0017 * fast) * plan.absorption - weight, 35);
    const x = (0.0046 - 0.0014 * run + 0.001 * down) * transfer + 0.0025 * bag + by * w.x + 0.006 * w.support;
    // In a low retreat the front leg is the trailing support. Transfer
    // the pelvis forwards while he rises or that knee would straighten
    // before the rear leg is ready to take the weight.
    let pressure = 0;
    for (const f of gait.feet) {
      const ahead = (p.x - f.at.x) * sin(heading) + (p.z - f.at.z) * cos(heading);
      const amount = f.lifted ? smooth(0.23, 0, f.span) : 1;
      pressure = max(pressure, smooth(0.017, 0.052, ahead) * amount);
    }
    const transferZ = step("support", pressure * gait.back * down * 0.017, 31);
    const ordinaryZ = mix(0.011 + 0.002 * walk + 0.003 * fast, 0.042, down);
    const z = mix(ordinaryZ, w.z, by) + 0.0019 * bag + 0.002 * attack - transferZ;
    at.hips.set(x, height + settle + s.dip, z).applyQuaternion(base).add(p);
    at.hips.y = mix(at.hips.y, eye.y - 0.08, climbing);
    if (r) rests.root(eye, standing);

    if (p.grounded && !s.climb && !s.hop && r < 0.5) {
      let hi = Infinity, lo = -Infinity;
      for (const limb of legs) {
        const range = limb.bounds();
        hi = min(hi, range.max);
        lo = max(lo, range.min);
      }
      const corrected = max(lo, min(hi, at.hips.y));
      const needed = at.hips.y - corrected;
      const drop = max(needed, damp(state.drop, needed, 19, dt));
      state.drop = min(at.hips.y - lo, drop);
      at.hips.y -= state.drop * (1 - r);
    } else state.drop = 0;

    // Share a small fraction of the variation in head height over the
    // lumbar joints. The shirt has only one joint below the ribs.
    at.waist.copy(lower).applyQuaternion(q.hips).add(at.hips);
    at.chest.copy(upper).applyQuaternion(q.waist).add(at.waist);
    const expected = eye.y + mix(-0.06182, -0.036, down);
    const give = clamp(expected - at.chest.y, -0.005, 0.0052) * (1 - r) * (1 - by);
    at.waist.y += give * 0.38;
    at.chest.y += give;
    q.head.copy(head);
    at.head.copy(face).applyQuaternion(q.head).add(seen);
    // The visible cowl follows the breastbone in a long stride.
    // Absorb residual height here, never by jolting the camera.
    const excess = max(0, at.head.distanceTo(at.chest) - 0.061);
    at.head.y -= step("crown", min(0.009, excess), 11) * (1 - r);
    // Recover the head with the rising chest. At release the camera
    // has often returned before the shoulders clear the load.
    const bent = max(by, smooth(0.009, 0.12, by) * smooth(0.13, 0.39, lean));
    if (bent > 0) {
      // The visible head comes with the reach. The view retains its
      // established path so the player can see past the working hand.
      // Project a cervical arc from the sternum. Keep a little
      // extension in reserve to clear a pot advancing under the chin.
      const pitch = lean * 0.805 + 0.04 - w.chin / headSpan;
      point.set(0, headSpan * cos(pitch), -headSpan * sin(pitch)).applyQuaternion(base).add(at.chest);
      at.head.lerp(point, bent);
    }
    // The visible head follows fast input within the reach of the
    // neck. Root motion, pointer movement and the eye are untouched.
    if (placed && !r) {
      point.subVectors(at.head, p).sub(crown).clampLength(0, 0.655 * dt);
      at.head.copy(crown).add(point).add(p);
    }
    crown.subVectors(at.head, p);
    at.neck.copy(cervical).applyQuaternion(q.chest).add(at.chest);
    neck.set(0, -0.014, 0.001 + 0.002 * down).applyQuaternion(base).add(at.head);
    at.neck.lerp(neck, mix(0.6, 0.9, down));
    // The collar keeps its space beneath the jaw. The eye still
    // receives the exact original nod, including while crouching.
    at.neck.y = min(at.neck.y, at.head.y - 0.012);
    if (bent) {
      // Use the whole neck to turn the face up. Drawing the neck
      // straight down from the skull pulls the cowl through the coat.
      const pitch = lean * 0.89 - 0.82 * w.chin / headSpan;
      neck.set(0, 0.042 * cos(pitch), -0.042 * sin(pitch)).applyQuaternion(base).add(at.chest);
      at.neck.lerp(neck, bent);
      const flex = q.chest.angleTo(q.head);
      if (flex > 1.14) q.head.slerp(q.chest, bent * (1 - 1.14 / flex));
    }
    point.subVectors(at.head, at.neck).normalize();
    axis.copy(skull).applyQuaternion(base);
    q.neck.setFromUnitVectors(axis, point).multiply(base);

    if (bent) {
      turn.copy(q.chest).slerp(q.head, 0.54);
      turn.multiply(bend.setFromAxisAngle(X, 0.104 * lean + 0.033 + 0.46 * w.chin / headSpan));
      q.neck.slerp(turn, bent);
    }

    // Shoulder offsets in eye space are consumed by the arms on the
    // following frame. Their world roots must travel with the shirt.
    point.copy(shoulder).applyQuaternion(q.chest).add(at.chest).sub(eye);
    point.applyQuaternion(turn.copy(base).invert()).sub(shoulderRest);
    const amount = placed ? 1 - Math.exp(-32 * dt) : 1;
    tuck.lerp(point, amount);
    placed = true;
  }
  return { reset, update, tuck, state };
}
