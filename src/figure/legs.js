import { Matrix4, Quaternion, Vector3 } from "three";
import { PI, X, Y, abs, atan2, clamp, cos, delta, leg, max, min, mix, radians, shank,
  sin, smooth, soleSide, sqrt, thigh, wrap } from "./motion.js";
import { sole } from "./sole.js";

const v = () => new Vector3(), q = () => new Quaternion();
const toLength = degrees => sqrt(thigh * thigh + shank * shank + 2 * thigh * shank * cos(degrees * radians));
const longest = toLength(7.5), shortest = toLength(142), bearing = toLength(13);
const sq = x => x * x;
const limit = (x, lo, hi) => sq(min(0, x - lo, hi - x));
const project = (d, axis) => d.addScaledVector(axis, -d.dot(axis)).normalize();

// The legs use independent bones in world space. Recover the bind frame of
// each link once. The two links share their knee plane even in a deep fold.
function link(name, next, turns) {
  const x = v(), y = v(), z = v(), matrix = new Matrix4();
  const frame = (axis, front, out) => {
    project(y.copy(front), axis);
    return out.setFromRotationMatrix(matrix.makeBasis(axis, y, z.crossVectors(axis, y)));
  };
  const back = frame(delta(name, next).normalize(), z.set(0, 0, -1), q()).invert();
  return (a, b, front) => frame(x.subVectors(b, a).normalize(), front, turns[name]).multiply(back);
}

export function makeLeg(f, at, turns, plan) {
  const k = f.side, s = soleSide(k), name = base => base + "_" + s;
  const upper = link(name("thigh"), name("shin"), turns), lower = link(name("shin"), name("foot"), turns);
  const offset = delta("hips", name("thigh")), ball = delta(name("foot"), name("toes"));
  const shoe = sole(k), H = at[name("thigh")], K = at[name("shin")], A = at[name("foot")];
  const toe = at[name("toes")], footQ = turns[name("foot")], toeQ = turns[name("toes")];
  const axis = v(), aim = v(), bend = v(), normal = v(), middle = v(), front = v(), tmp = v(), back = v();
  const hipBack = q(), footBack = q(), turn = q();
  const range = { min: -Infinity, max: Infinity };
  const joint = { hip: 0, ankle: 0, side: 0, out: 0, pole: 0 };
  let free = 0, radius = 0, actual = 0, previous = 0, lastPole = 0, have = false, flex = 0;
  const hip = () => H.copy(offset).applyQuaternion(turns.hips).add(at.hips);

  // Compute the interval of pelvis heights the two links can actually
  // support. The rear leg also needs room to bend before it leaves the floor.
  function bounds() {
    hip();
    free = f.lifted ? 1 : 0;
    shoe.place(f, f.angle, free);
    const x = shoe.at.x - H.x, z = shoe.at.z - H.z;
    const r2 = x * x + z * z, above = shoe.at.y - H.y + at.hips.y;
    const level = above + sqrt(max(0, bearing * bearing - r2));
    const limit = back.set(0, -cos(27 * radians), sin(27 * radians)).applyQuaternion(turns.hips);
    const rx = x - thigh * limit.x, rz = z - thigh * limit.z;
    const rear = x * limit.x + z * limit.z > leg * (sq(limit.x) + sq(limit.z));
    const b = above - thigh * limit.y + sqrt(max(0, sq(shank * 0.985) - rx * rx - rz * rz));
    const weight = f.lifted ? max(smooth(0.34, 0, f.span), smooth(0.48, 0.925, f.span)) : 1;
    const top = rear ? min(level, b) : level;
    range.max = mix(at.hips.y, max(above + 0.037, top), weight);
    range.min = above + sqrt(max(0, sq(shortest + 0.001) - r2));
    if (H.y - shoe.at.y < 0.042 && r2 < 0.00145) {
      // A deeply bent knee often has to roll up onto the ball to keep
      // the ankle within range. Reserve that room before posing the back.
      shoe.place(f, max(-1.217, min(-0.92, f.angle, previous - 0.065)), free);
      const xy = sq(shoe.at.x - H.x) + sq(shoe.at.z - H.z);
      range.min = max(range.min, shoe.at.y - H.y + at.hips.y + sqrt(max(0, sq(shortest + 0.0005) - xy)));
    }
    return range;
  }

  function circle() {
    axis.subVectors(A, H);
    const distance = axis.length();
    if (distance > 1e-7) axis.multiplyScalar(1 / distance);
    else axis.set(0, -1, 0);
    const reach = clamp(distance, shortest, longest);
    if (reach !== distance) A.copy(H).addScaledVector(axis, reach);
    const along = (sq(thigh) - sq(shank) + sq(reach)) / (2 * reach);
    radius = sqrt(max(0, sq(thigh) - sq(along)));
    flex = Math.acos(clamp((sq(reach) - sq(thigh) - sq(shank)) / (2 * thigh * shank), -1, 1));
    middle.copy(H).addScaledVector(axis, along);
    project(front.copy(aim), axis);
    if (front.lengthSq() < 0.5) project(front.set(k, 0, 0), axis);
    normal.crossVectors(axis, front).normalize();
  }

  // The ankle can hinge farther than it can roll. Use the remaining
  // degree of freedom around the hip-to-ankle line to keep the knee
  // travelling over the toes, including lateral and backward steps.
  function sample(a) {
    bend.copy(front).multiplyScalar(cos(a)).addScaledVector(normal, sin(a));
    K.copy(middle).addScaledVector(bend, radius);
    tmp.subVectors(K, H).applyQuaternion(hipBack);
    joint.hip = atan2(-tmp.z, -tmp.y);
    joint.out = tmp.x / thigh;
    tmp.subVectors(A, K).applyQuaternion(footBack);
    joint.ankle = atan2(tmp.z, -tmp.y);
    joint.side = tmp.x / shank;
    const clearance = free ? 0 : max(0, 0.012 - (K.y - f.at.y));
    return 0.004 * sq(a) + 0.003 * sq(lastPole - a) + 12000 * sq(clearance) +
      3 * limit(joint.hip, -0.473, 2.30) + 2 * limit(k * joint.out, -0.061, 0.66) +
      3 * limit(joint.side, -0.34, 0.34) + 0.05 * limit(joint.ankle, -0.94, 0.51);
  }

  function align(angle, dt) {
    A.copy(shoe.place(f, angle, free));
    footQ.copy(shoe.foot);
    toeQ.copy(shoe.toes);
    footBack.copy(footQ).invert();
    circle();
    let best = sample(0), delta = 0;
    if (best > 0.0001) {
      for (let i = -6; i <= 6; i++) {
        const a = i * 0.125, cost = sample(a);
        if (cost < best) { best = cost; delta = a; }
      }
      const left = sample(delta - 0.063), right = sample(delta + 0.063);
      delta += 0.0315 * clamp((left - right) / max(1e-12, left + right - 2 * best), -1, 1);
    }
    if (have) delta = clamp(delta, lastPole - 18 * dt, lastPole + 18 * dt);
    sample(delta);
    joint.pole = delta;
    actual = angle;
  }

  function solve(hips, low, dt, air, adjust) {
    hip();
    free = f.lifted || air ? 1 : 0;
    const outward = k * (0.133 + 0.238 * low);
    const yaw = f.yaw + wrap(hips - f.yaw) * 0.42;
    aim.set(outward, 0, -1).applyAxisAngle(Y, yaw);
    hipBack.copy(turns.hips).invert();
    if (adjust) {
      A.copy(shoe.place(f, f.angle, free));
      footQ.copy(shoe.foot);
      toeQ.copy(shoe.toes);
      adjust(s, k, H, A, footQ, toeQ, aim);
      circle();
      K.copy(middle).addScaledVector(front, radius);
      bend.copy(front);
      actual = f.angle;
      joint.pole = 0;
    } else {
      const goal = have ? clamp(f.angle, previous - 16 * dt, previous + 16 * dt) : f.angle;
      align(goal, dt);
      for (let i = 0; i < 4; i++) {
        // Retire the trailing ankle extension as the knee folds. Even in
        // a deep scurry the instep and kneecap should face the same way.
        const low = max(-0.93, flex * 0.55 - 1.42);
        const by = clamp(joint.ankle, low, 0.48) - joint.ankle;
        if (abs(by) < 0.004) break;
        const reach = have ? 18.2 * dt : 2;
        const next = clamp(actual + by * 0.86, max(-1.217, previous - reach), min(0.44, previous + reach));
        if (next === actual) break;
        align(next, dt);
      }
    }
    // FK through the hip in swing. The knee leads the foot, then the
    // lower leg comes through. Fade both turns before the contact frame.
    if (f.lifted && !adjust && !air) {
      const arc = sq(sin(PI * f.span));
      const room = smooth(shortest, shortest + 0.015, A.distanceTo(H));
      const kick = arc * (1 - 0.66 * low) * room * plan.swingLead * f.lead;
      const right = tmp.copy(X).applyAxisAngle(Y, yaw);
      axis.subVectors(A, K).applyAxisAngle(right, -kick * 0.71);
      K.sub(H).applyAxisAngle(right, kick).add(H);
      A.copy(K).add(axis);
    }
    lastPole = joint.pole;
    previous = actual;
    have = true;
    f.solved = actual;
    upper(H, K, bend);
    lower(K, A, bend);
    toe.copy(ball).applyQuaternion(footQ).add(A);
    f.contact.copy(shoe.contact).sub(shoe.at).add(A);
  }

  function reset() {
    free = previous = lastPole = 0;
    have = false;
  }
  return { solve, reset, bounds, fit: shoe.fit, joint };
}
