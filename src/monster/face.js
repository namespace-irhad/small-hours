// Gaze, lids and nape for the fireside giant. The eyes can change focus in
// the time it takes his chin to lift. No second detection cone lives here.
import { Quaternion, Vector3 } from "three";
import { REST } from "./rest.js";
import { RAD, abs, atan2, clamp, drift, exp, heavy, hypot, max, min, mix, nearest, sin, smooth } from "./motion.js";

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const nod = REST.nod * RAD;

export function makeFace(object, look, plan, set, pos, q) {
  const eyes = ["eyeL", "eyeR"].map(n => object.getObjectByName(n));
  const lids = object.getObjectByName("body").morphTargetInfluences;
  const head = [heavy(nod), heavy(), heavy(0.045)], pupil = [heavy(), heavy(-0.12)];
  const focus = new Vector3(), dir = new Vector3(), interocular = new Vector3().lerpVectors(eyes[0].position, eyes[1].position, 0.5);
  const skull = new Quaternion(), relative = new Quaternion(), rotation = new Quaternion();
  let bearing, pitch, yaw, awake, blink, due, lid, first;

  function reset() {
    for (const joint of [...head, ...pupil]) joint.reset();
    focus.set(0.3, 0.6, -3);
    bearing = pitch = yaw = awake = blink = 0;
    due = 2.9;
    lid = 1;
    first = true;
  }
  reset();

  // The target belongs to the game, including its listening delay. While
  // he is lifting the thief use the position of the eyes above his fist.
  function aim(dt, m, attention) {
    if (m.look) focus.copy(m.look);
    if (m.grabbed) {
      const hand = m.hands[m.arm?.side ? "right" : "left"];
      dir.copy(hand);
      // His hand is 0.10 above the player origin. In play.js the eye
      // rides 0.235 above that origin once the lift has settled.
      dir.y += 0.135;
      dir.z -= 0.02;
      focus.lerp(dir, smooth(0.12, 0.75, hand.y));
    }
    dir.subVectors(focus, pos.head);
    const flat = hypot(dir.x, dir.z), raw = atan2(-dir.x, -dir.z);
    if (attention > 0.02 || m.lookAmount > 0.02) {
      // Stay on the chosen shoulder until the source passes well out of
      // the blind sector. The head and back also have separate rate limits.
      const nearby = nearest(raw, bearing);
      bearing = abs(nearby) < 3.72 ? nearby : raw;
    } else bearing *= exp(-dt * 2);
    pitch = clamp(atan2(dir.y + 0.022, max(flat, 0.12)), -1.24, 0.7);
    yaw = clamp(bearing, -2.45, 2.45) * attention;
    return yaw;
  }

  function update(dt, time, m, air, up, attention, body) {
    const quiet = 1 - up, active = !!m.grabbed;
    const asleep = nod - plan.slump * RAD + air.chin * 0.079;
    const listen = air.flinch * clamp(((m.heard?.x ?? 0.3) - 0.3) * -2, -1, 1);
    const away = mix(asleep, -0.16, up) + 0.044 * air.flinch;
    const twist = clamp(yaw - body[1], -1.34, 1.34);
    const wantYaw = body[1] * 0.95 + twist * 0.93 + 0.02 * drift(time, 1) * up + 0.068 * listen;
    const catchBreath = smooth(0.04, 0.65, (m.eyes ?? 0) - up);
    const wantPitch = catchBreath * 0.24 + mix(away, clamp(pitch * (active ? 0.95 : 0.82), -0.96, 0.43), attention) + 0.009 * drift(time, 4) * up;
    const wantRoll = body[2] * 0.35 + twist * 0.085 * attention + 0.025 * drift(time * 0.43, 8) + 0.053 * quiet - 0.034 * listen;
    if (first) {
      head[0].reset(wantPitch); head[1].reset(wantYaw); head[2].reset(wantRoll);
    }
    const response = (active ? 0.125 : 0.235) * plan.response;
    const headYaw = head[1].go(wantYaw, response, dt, 0.88, 3.82);
    const headPitch = head[0].go(wantPitch, response * 0.92, dt, 0.88, 2.8);
    const headRoll = head[2].go(wantRoll, 0.36 * plan.response, dt);
    skull.setFromAxisAngle(Y, headYaw)
      .multiply(rotation.setFromAxisAngle(X, headPitch - nod))
      .multiply(rotation.setFromAxisAngle(Z, headRoll));
    const offset = skull.angleTo(q.chest);
    if (offset > 1.42) skull.slerp(q.chest, 1 - 1.42 / offset);
    if (!first) skull.copy(relative.copy(q.head).rotateTowards(skull, 4.53 * dt));
    set("neck1", relative.copy(q.chest).slerp(skull, 0.30));
    set("neck2", relative.copy(q.chest).slerp(skull, 0.66));
    set("head", skull);
    const loose = -0.107 * air.jaw * quiet;
    set("jaw", relative.copy(skull).multiply(rotation.setFromAxisAngle(X, loose)));

    // Decompose what is left relative to the line between his eyes.
    dir.subVectors(focus, pos.head).applyQuaternion(relative.copy(skull).invert());
    dir.sub(interocular).normalize().applyAxisAngle(X, -nod);
    const ey = pupil[0].go(clamp(atan2(-dir.x, max(0.15, -dir.z)), -0.6, 0.6) * attention + 0.011 * drift(time, 2) * up, 0.048, dt);
    const ep = pupil[1].go(clamp(Math.asin(clamp(dir.y, -1, 1)), -0.5, 0.35) * attention - 0.12 * (1 - attention), 0.052, dt);
    relative.setFromAxisAngle(X, nod).multiply(rotation.setFromAxisAngle(Y, ey)).multiply(rotation.setFromAxisAngle(X, ep));
    for (const eye of eyes) eye.quaternion.copy(relative);

    // Start the blink clock when the lids open. Time spent asleep must
    // never schedule a blink just as he notices the first sound.
    const wide = m.eyes ?? 0;
    if (wide < 0.5) { awake = blink = 0; due = 2.9; }
    else awake += dt;
    if (awake > due && !m.phase && !m.sees && !active && wide > 0.97) {
      blink = 0.26;
      due = awake + 3.3 + 2.7 * abs(sin(time * 2.1));
    }
    blink = max(0, blink - dt);
    const shut = smooth(0.26, 0.175, blink) * smooth(0, 0.15, blink);
    lid += (max(1 - wide, shut) - lid) * (1 - exp(-dt * 32));
    const low = 0.23 * max(0, -ep) * wide;
    lids[0] = min(1.25, mix(-0.16, 1.25, lid) + low - 0.14 * air.flinch);
    lids[1] = min(1.25, mix(-0.06, 1.25, lid) + low - 0.078 * air.flinch);
    look.shine(wide * (1 - shut));
    first = false;
  }
  return { reset, aim, update };
}
