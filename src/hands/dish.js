// The prop supplies every frame of the tilt and the lid's flight.
// The two wrists follow the real material until the fingers uncurl.
import { Quaternion, Vector3 } from "three";
import { Y, mix } from "../figure/motion.js";
import { braceKey, gripKey, lidKnob } from "./grip-keys.js";

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

export function dishHands({ left, right, restPose, between, shaped, onFood, toBody, ease, FINGERS }) {
  const handle = gripKey(right, lidKnob), lean = gripKey(left, braceKey);

  function open(plan, p, item, t) {
    const support = onFood(left, lean, item);
    const close = ease(0, 0.221, t);
    const braced = between(plan.start.L, support, close);
    const around = Math.sin(Math.PI * close);
    braced.p.x -= 0.008 * around;
    braced.p.z += 0.01 * around;
    // The lower wall takes his weight, then the fingers open outwards.
    const off = ease(0.331, 0.502, t);
    braced.p.x -= 0.013 * off;
    braced.p.z += 0.014 * off;
    const arm = restPose(left, p);
    const clear = { ...arm, p: toBody(v().copy(p)).add(v(-0.058, 0.068, -0.012)) };
    const freeHand = between(braced, clear, ease(0.348, 0.563, t));
    const brace = between(freeHand, arm, ease(0.701, 0.973, t));

    // Come over the rim, swivel towards the knob and curl over its
    // shoulder. The rounded knob allows a small turn in the palm.
    const contact = toBody(item.lid.clone());
    contact.y -= 0.046;
    const q = new Quaternion().setFromAxisAngle(Y, -0.56 - 0.44 * ease(0.332, 0.51, t));
    const pinch = onFood(right, handle, { p: contact, q, s: 1 });
    const lift = ease(0, 0.282, t);
    const reach = between(plan.start.R, pinch, lift, ease(0.19, 0.279, t));
    reach.p.y += 0.027 * Math.sin(Math.PI * lift);

    // Knob travel is 170 mm, roughly three arm lengths. Release
    // while it still has momentum. Follow it with an open palm.
    const free = ease(0.463, 0.672, t);
    const guide = toBody(v().copy(p)).add(v(0.082,
      mix(0.139, 0.078, ease(0.59, 0.78, t)), -0.062));
    reach.p.lerp(guide, free);
    // Give the thumb clearance to unhook from the cap first.
    reach.p.y += 0.0016 * ease(0.454, 0.51, t) * (1 - free) + 0.006 * Math.sin(Math.PI * free);
    const h = shaped(reach, FINGERS.open, ease(0.453, 0.539, t));
    const home = ease(0.621, 0.942, t);
    const r = between(h, restPose(right, p), home);
    r.p.z += 0.022 * Math.sin(Math.PI * home);
    return { L: brace, R: r };
  }

  function palms(hand, grip, frame, plan, t, release, wide) {
    let goal = onFood(hand, grip, frame);
    if (release) {
      goal.p.add(v(0.009 * hand.k, 0.0045, wide ? 0.01 : 0.0065).multiplyScalar(release));
      goal = shaped(goal, FINGERS.easy, release);
    }
    if (!plan) return goal;
    const start = plan.start[hand.s], late = hand === left ? 0.05 : 0;
    const e = ease(0.02 + late, 0.6 + late, t);
    const circle = wide ? 0.006 : 0;
    const side = v(hand.k * (0.018 + circle), 0.006, wide ? 0.022 : 0.008)
      .multiplyScalar(1 - ease(0.44, 0.656 + late * 0.64, t));
    const h = {
      p: start.p.clone().lerp(goal.p.add(side), e),
      q: start.q.clone().slerp(goal.q, ease(0.05, 0.55, t)),
      curl: start.curl, thumb: start.thumb,
    };
    return shaped(shaped(h, FINGERS.open, ease(0.05, 0.38, t)), goal, ease(0.412, 0.633, t));
  }
  return { open, palms };
}
