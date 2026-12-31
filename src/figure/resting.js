// These requests come from the opening, the jar and external pose studies.
// Keep their authored marks and blend the ankles into the same leg chains.
import { Matrix4, Quaternion, Vector3 } from "three";
import { PI, X, Y, abs, bind, clamp, damp, max } from "./motion.js";
import { FOOT } from "./sole.js";

export function restPoses(at, q) {
  const want = { kneel: 0, sit: 0, lie: 0, prone: 0, still: false, head: null, feet: null };
  const now = { kneel: 0, sit: 0, lie: 0, prone: 0 };
  const states = Object.keys(now);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const matrix = new Matrix4(), turn = new Quaternion(), flat = new Quaternion(), tilt = new Quaternion();
  let floor = 0, yaw = 0, rest = 0, marks;
  function reset() {
    for (const state of states) now[state] = 0;
    marks = null;
    rest = 0;
  }
  function update(dt, y, heading) {
    floor = y;
    yaw = heading;
    rest = 0;
    for (const key of states) {
      const to = clamp(want[key] ?? 0);
      now[key] = damp(now[key], to, 7, dt);
      if (abs(now[key] - to) < 0.002) now[key] = to;
      rest = max(rest, now[key]);
      want[key] = 0;
    }
    if (now.lie && want.head && want.feet) marks = [want.head.clone(), want.feet.clone()];
    turn.setFromAxisAngle(Y, yaw);
    if (now.lie && marks) {
      a.subVectors(marks[0], marks[1]).normalize();
      b.crossVectors(a, Y).normalize();
      c.crossVectors(b, a).negate();
      flat.setFromRotationMatrix(matrix.makeBasis(b, a, c));
      if (a.set(0, 0, -1).applyQuaternion(flat).y < 0) flat.multiply(tilt.setFromAxisAngle(Y, PI));
    }
    return rest;
  }
  function root(eye, standing) {
    const { sit, prone, kneel, lie } = now;
    if (kneel) {
      const h = floor + clamp(eye.y - floor - 0.078, 0.031, 0.048);
      a.set(0, h - eye.y, 0.016).applyQuaternion(turn).add(eye);
      at.hips.lerp(a, kneel);
    }
    if (sit) {
      a.set(0, floor - eye.y + 0.0165, 0.012).applyQuaternion(turn).add(eye);
      at.hips.lerp(a, sit);
    }
    if (prone) {
      a.set(0, floor - eye.y + 0.014, 0.069).applyQuaternion(turn).add(eye);
      at.hips.lerp(a, prone);
    }
    if (lie && marks) {
      a.copy(bind.hips).sub(standing).applyQuaternion(flat).add(eye);
      at.hips.lerp(a, lie);
    }
    for (const name of ["hips", "waist", "chest"]) {
      const pitch = name === "hips" ? -0.075 : -0.28;
      const rotation = q[name];
      if (kneel) rotation.slerp(turn.clone().multiply(tilt.setFromAxisAngle(X, pitch)), kneel);
      if (sit) rotation.slerp(turn.clone().multiply(tilt.setFromAxisAngle(X, 0.19)), sit);
      if (prone) rotation.slerp(turn.clone().multiply(tilt.setFromAxisAngle(X, -1.44)), prone);
      if (lie && marks) rotation.slerp(flat, lie);
    }
  }

  function legs(s, k, hip, ankle, foot, toes, pole) {
    const { sit, prone, kneel, lie } = now;
    if (kneel) {
      a.set(k * 0.019, floor + 0.009 - at.hips.y, -0.03).applyQuaternion(turn).add(at.hips);
      b.set(k * 0.001, 0.007, 0.0405).applyQuaternion(turn).add(a);
      ankle.lerp(b, kneel);
      pole.lerp(a.sub(hip).normalize(), kneel);
      foot.slerp(tilt.copy(turn).multiply(flatten(-1.25)), kneel);
      toes.slerp(turn, kneel);
    }
    if (sit) {
      a.set(k * 0.02, floor + FOOT.high - at.hips.y, -0.045 - 0.004 * k).applyQuaternion(turn).add(at.hips);
      ankle.lerp(a, sit);
      pole.lerp(c.set(k * 0.15, 1, -0.4).applyQuaternion(turn), sit);
      foot.slerp(tilt.setFromAxisAngle(Y, yaw - k * 0.15), sit);
      toes.slerp(foot, sit);
    }
    if (prone) {
      a.set(k * 0.019, floor + 0.011 - at.hips.y, k < 0 ? 0.0785 : 0.0745).applyQuaternion(turn).add(at.hips);
      ankle.lerp(a, prone);
      pole.lerp(c.set(k * 0.3, -1, 0).applyQuaternion(turn), prone);
      foot.slerp(tilt.setFromAxisAngle(Y, yaw + k * 0.2).multiply(flatten(-2.5)), prone);
      toes.slerp(foot, prone);
    }
    if (lie && marks) {
      a.copy(bind["foot_" + s]).sub(bind.hips);
      a.x *= 0.8;
      a.y *= k < 0 ? 0.985 : 0.93;
      ankle.lerp(a.applyQuaternion(flat).add(at.hips), lie);
      pole.lerp(c.set(k * 0.35, 0, -1).applyQuaternion(flat), lie);
      foot.slerp(tilt.copy(flat).multiply(side.setFromAxisAngle(Y, -k * 0.4)).multiply(flatten(-0.35)), lie);
      toes.slerp(foot, lie);
    }
  }
  const side = new Quaternion(), pitch = new Quaternion();
  const flatten = a => pitch.setFromAxisAngle(X, a);
  return { want, now, reset, update, root, legs, get marks() { return marks; } };
}
