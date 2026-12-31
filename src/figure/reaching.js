// What has to move before an arm can get to the boards. The rules own
// reachability, the action clock, the object and the player's position.
// This controller works in the turning frame of the chest, in metres.
import { Vector3 } from "three";
import { carrying } from "./carrying.js";
import { Y, clamp, damp, leg, max, min, mix, smooth } from "./motion.js";

const clearance = 0.018; // leave the near edge and a toe clear
const arm = 0.05746;
const use = (t, low, high, release, off) => smooth(low, high, t) * smooth(off, release, t);

export function reaching(plan) {
  const from = new Vector3(), l = new Vector3(), r = new Vector3();
  const w = { by: 0, low: 0, pitch: 0, height: 0, x: 0, z: 0, turn: 0, roll: 0,
    brace: 0, spread: 0, step: 0, stepTime: 0, support: 0, drag: 0, carry: 0, chin: 0 };
  const supportDish = carrying(plan, w);
  let set = false;
  function reset() {
    set = false;
    for (const k in w) w[k] = 0;
  }
  function update(dt, p, s, task) {
    const a = p.act, name = a?.kind, t = a?.t ?? 0;
    const picking = name === "loot" || name === "seize" || name === "lid" || name === "full";
    const active = !!p.carrying || picking || task?.light || task?.vessel;
    w.brace = 0;
    if (task?.vessel && s.grounded && !s.climb && !s.hop && !s.still) {
      set = true;
      return supportDish(dt, p, s, task);
    }
    w.chin = damp(w.chin, 0, 21, dt);
    if (task?.lower && !picking && !p.carrying && s.grounded) {
      // Curve the loaded shoulder round the ribs. Keep the outside
      // leg underneath him until the strap has cleared that shoulder.
      const drop = smooth(0, 0.79, task.lower);
      w.by = drop;
      w.low = mix(0.36, 1, s.low);
      w.height = mix(0.064, 0.043, s.low);
      w.pitch = mix(0.43, 1.16, s.low);
      w.x = 0.0045;
      w.z = mix(0.007, 0.032, s.low);
      w.turn = 0.39 * drop;
      w.roll = 0.19 * drop;
      set = true;
      return w;
    }
    // Keep the hands and the torso on a single clock. A cancelled
    // reach can become a run on the very next input frame.
    if (!active || !s.grounded || s.climb || s.hop || s.still) {
      w.by = damp(w.by, 0, s.run ? 19 : 12, dt);
      w.support = damp(w.support, 0, 18, dt);
      if (w.by < 0.0002) reset();
      return w;
    }
    const drag = task?.pull ? 1 : 0;
    const carry = p.carrying && !p.carrying.dragging ? 1 : 0;
    const target = picking && a.from ? from.subVectors(a.from, p).applyAxisAngle(Y, -s.yaw) : from.set(0, 0, -leg);
    const distance = clamp(-target.z, 0.018, 0.17);
    const floor = target.y;
    const tall = min(task?.size?.[1] ?? 0, 0.138);
    const depth = min(task?.size?.[2] ?? 0.03, 0.17);
    const large = name === "seize" || name === "lid";
    const loose = name === "loot" || name === "full";
    const u = task?.fraction ?? t;
    // A trailing foot is still in support when the other one goes
    // beside the object. Far objects need a longer split stance.
    const plant = large ? 0.42 : 0.214;
    const contact = large ? 0.66 : 0.428;
    const lift = large ? 0.985 : 0.606;
    const start = large ? 0.054 : 0.022;
    const brace = picking && t > start && t < (large ? 0.77 : 0.873);
    const down = picking ? use(u, 0, plant, contact, lift) : 0;
    const take = loose ? use(u, 0.004, 0.215, 0.798, 1.015) : large ? smooth(0, 0.43, t) : 0;
    const stow = loose ? use(u, 0.434, 0.667, 0.775, 0.974) : 0;
    const relief = clamp(1 - s.low);
    if (brace) {
      w.brace = target.x > 0.023 ? 1 : -1;
      w.step = clamp(distance - depth * 0.34 - clearance, 0.021, 0.067);
      w.spread = leg * mix(0.334, 0.284, smooth(0.028, 0.066, w.step));
      w.stepTime = clamp((a.time ?? 1.52) * (plant - start) * 0.74, 0.146, 0.248);
    }
    const support = brace ? -w.brace * use(u, 0, 0.065, plant * 0.66, plant + 0.04) : 0;
    w.support = damp(w.support, support, 24, dt);
    if (task) {
      l.subVectors(task.left, p).applyAxisAngle(Y, -s.yaw);
      r.subVectors(task.right, p).applyAxisAngle(Y, -s.yaw);
    }
    // Predict the hand centre while the fingers are still opening.
    // Pass to the measured wrist paths as soon as they settle. A hand
    // leaving to pull open the sack mustn't drag the chest off the load.
    const focus = smooth(plant - 0.03, contact - 0.01, u);
    const one = loose ? smooth(0.41, 0.54, u) : 0;
    const joined = task && (picking || carry || drag);
    const grasp = joined ? mix(l.y, r.y, 0.5 + 0.5 * one) : 0.085;
    const advance = joined ? -mix(l.z, r.z, 0.5 + 0.5 * one) : 0.075;
    const guess = floor + clamp(tall * 0.46, 0.011, 0.087);
    const wrist = picking ? mix(guess, grasp, focus) : grasp;
    const ahead = picking ? mix(distance - min(0.04, depth * 0.28), advance, focus) : advance;
    const fall = 1 - smooth(0.014, 0.113, wrist);
    const low = max(s.low, fall * (1 - 0.52 * drag));
    const turn = clamp(-target.x * 3.2 * down + 0.44 * stow, -0.37, 0.49);
    const toSide = clamp(target.x * 0.44, -0.014, 0.014) * down - 0.012 * stow;
    const pulling = drag * clamp(s.speed / 0.09);
    const pitch = mix(0.48 + 0.22 * carry, 1.498, low) - 0.267 * pulling - 0.13 * stow;
    const long = smooth(0.081, 0.11, distance) * down;
    const height = mix(0.081 - 0.004 * carry, 0.042, low) - 0.004 * drag + 0.0038 * long;
    // Sum of shoulder lead and horizontal arm reach. The trunk gains
    // reach as the wrist descends and the legs take the load.
    const lead = arm * mix(0.839, 0.56, low) + mix(0.019, 0.037, low);
    let z = clamp(lead - ahead, -0.0365, 0.019);
    if (drag) z = clamp(0.046 - advance, -0.015, 0.022) + 0.003 * pulling;
    if (carry) z = max(-0.008, z);
    if (loose) z += 0.005 * stow + 0.001 * long;
    // While already crouched the pelvis starts behind both heels.
    // Draw that support forward as the new step accepts the weight.
    const k = task?.light ? 0.44 * task.light : picking ? max(take, carry) : 1;
    const ramp = set ? 1 : 0;
    const follow = (key, value, rate) => w[key] = ramp ? damp(w[key], value, rate, dt) : value;
    follow("by", k, picking ? 36 : 14);
    follow("low", low, 26);
    follow("pitch", pitch * plan.fold, 21);
    follow("height", height, 24);
    follow("turn", turn, 20);
    follow("roll", 0.061 * stow + drag * 0.028, 18);
    follow("x", toSide, 20);
    follow("z", z - 0.002 * (1 - relief) * down, 26);
    follow("drag", drag, 18);
    follow("carry", carry, 18);
    set = true;
    return w;
  }
  return { reset, update, state: w };
}
