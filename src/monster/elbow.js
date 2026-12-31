import { Matrix4, Quaternion, Vector3 } from "three";
import { abs, atan2, clamp, cos, exp, hypot, max, min, mix, nearest, sin, smooth } from "./motion.js";

const v = () => new Vector3(), q = () => new Quaternion();
const orientation = new Matrix4(), binormal = v();
const roll = (a, b, c) => atan2(binormal.crossVectors(a, b).dot(c), a.dot(b));
const twist = (q, axis) => 2 * atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
const frame = (out, x, y) => out.setFromRotationMatrix(orientation.makeBasis(x, y, binormal.crossVectors(x, y)));
const sq = x => x * x, inside = x => sq(min(x, 0));
const project = (p, axis) => p.addScaledVector(axis, -p.dot(axis)).normalize();

// The clothed thighs are fixed relative to the stool. Approximate each with
// a tapered line from the upper part of the leg to the front of the knee.
// Probe the actual skin separately in the motion study.
function closeToLeg(x, y, z, radius) {
  if (y > 0.98 || z > -0.34 || z < -1.12 || x < -0.31 || x > 0.91) return 0;
  const t = clamp((-z - 0.48) / 0.35), right = x > 0.3;
  const center = right ? 0.46 + 0.085 * t : 0.134 - 0.087 * t;
  const line = (right ? 0.679 : 0.664) - 0.069 * t;
  const dx = x - center, dy = y - line, dz = z + 0.48 + 0.35 * t;
  const d2 = dx * dx + dy * dy + dz * dz;
  const r = radius + 0.171 - t * 0.041;
  return d2 >= r * r ? 0 : sq(r - Math.sqrt(d2));
}

function elbowSpace(start, end, radius, taper) {
  let pressure = 0;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, r = radius - taper * t;
    const x = mix(start.x, end.x, t), y = mix(start.y, end.y, t), z = mix(start.z, end.z, t);
    pressure += closeToLeg(x, y, z, r);
    if (x < -0.56 && z > -1.25 && z < 0.73)
      pressure += inside(max(0.7 + x, 0.75 - y, y - 0.82, -1.1 - z, z - 0.58) - r - 0.027) * 2;
  }
  return pressure;
}

// Two bones, with one remaining degree of freedom on the elbow circle.
// Keep the old bend direction as that circle changes shape. This matters
// most when he misses, drops behind the table edge and gropes underneath.
export function makeElbow(s, pos, turns, set, place) {
  const { k, n, rest, l1, l2 } = s, length = l1 + l2;
  const axis = v(), elbow = v(), wrist = v(), pole = v(), prior = v(), normal = v(), fore = v(), upper = v();
  const point = v(), aim = v(), across = v(), start = v(), neutral = v(), plane = v();
  const hand = q(), upperTurn = q(), foreTurn = q(), base = q(), tmp = q(), orient = q();
  const preferred = v(), last = v();
  const r = new Vector3(-k * 0.418, -0.318, -0.851).normalize();
  const normalDown = v().copy(rest.down).lerp(new Vector3(0, -1, 0), 0.14);
  const restSide = v().crossVectors(r, normalDown).normalize();
  let have = false;
  function reset() {
    have = false;
    preferred.copy(rest.pole);
  }
  function shape(bend) {
    point.copy(start).addScaledVector(bend, s.radius);
    fore.subVectors(wrist, point).normalize();
    let cost = elbowSpace(s.shoulderAt, point, 0.121, 0.015) + elbowSpace(point, wrist, 0.104, 0.056);
    const lateral = max(0, abs(fore.dot(restSide)) - 0.50);
    cost += s.resting * (0.28 * sq(lateral) + 0.1 * inside(fore.dot(r) - 0.56));
    cost += s.press * 0.39 * inside(fore.y + 0.89);
    cost += s.hearth * 0.26 * inside(-k * fore.x - 0.36);
    return cost;
  }

  function solve(shoulder, dt, search) {
    const aimQ = search ? s.aim : hand;
    axis.copy(s.offset).applyQuaternion(aimQ);
    axis.subVectors(s.target, axis).sub(shoulder);
    const reach = max(1e-9, axis.length());
    axis.multiplyScalar(1 / reach);
    const soft = length * 0.978;
    const d = reach <= soft ? max(0.325, reach) : soft + length * 0.021 * (1 - exp((soft - reach) / (length * 0.021)));
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    s.radius = Math.sqrt(max(0, l1 * l1 - x * x));
    start.copy(shoulder).addScaledVector(axis, x);
    wrist.copy(shoulder).addScaledVector(axis, d);
    if (search) {
      const y = clamp(atan2(k * (s.target.x - shoulder.x), max(0.1, shoulder.z - s.target.z)), -0.68, 1.46);
      const lifted = smooth(0.7, 0.96, s.target.y);
      aim.set(k * cos(y), -0.34 + 0.63 * lifted * s.board, sin(y));
      const travel = s.carry ? smooth(0.34, 0.07, s.target.y) : 1 - lifted;
      aim.lerp(across.set(k * 0.84, 0, -0.63), s.center * travel);
      aim.lerp(across.set(k * 0.19, -0.27, 0.95), s.edge);
      aim.lerp(across.set(k, -0.24, 0.18), s.resting).normalize();
      preferred.lerp(aim, have ? 1 - exp(-dt * 18) : 1).normalize();
    }
    project(neutral.copy(preferred), axis);
    project(prior.copy(have ? last : preferred), axis);
    if (prior.lengthSq() < 0.5) project(prior.set(k, 0, 0), axis);
    if (!search) project(pole, axis);
    else {
      normal.crossVectors(axis, neutral);
      let best = Infinity, angle = 0;
      const before = roll(neutral, prior, axis);
      const cost = a => {
        plane.copy(neutral).multiplyScalar(cos(a)).addScaledVector(normal, sin(a));
        return shape(plane) + 0.002 * sq(a) + 0.001 * sq(before - a);
      };
      // One local parabolic refinement avoids snapping to a discrete pole.
      for (let i = -9; i <= 9; i++) {
        const a = i * 0.17, value = cost(a);
        if (value < best) { angle = a; best = value; }
      }
      const left = cost(angle - 0.09), right = cost(angle + 0.09);
      angle += clamp((left - right) / max(1e-10, left + right - 2 * best), -1, 1) * 0.045;
      const shift = have ? clamp((angle - before) * (1 - exp(-dt * 26)), -5.5 * dt, 5.5 * dt) : angle - before;
      pole.copy(prior).applyAxisAngle(axis, shift);
    }
    elbow.copy(start).addScaledVector(pole, s.radius);
    fore.subVectors(wrist, elbow).normalize();
  }

  // The wrist turns after the elbow. In the last part of a stroke the
  // fingers skim parallel to the ground and the elbow takes the bend.
  function aimHand(dt) {
    const elevated = smooth(0.35, 0.63, s.target.y);
    const horizontal = hypot(fore.x, fore.z);
    const inclination = clamp(atan2(fore.y, horizontal) * 0.72 - 0.065, -0.84, 0.45);
    const arch = max(smooth(-0.78, -0.935, fore.y), s.hearth * 0.84) * s.press;
    const pitch = mix(inclination, -0.045 - 0.16 * arch, s.press);
    s.arch = arch;
    let yaw = atan2(fore.x, -fore.z);
    if (s.hearth > 0) {
      const hint = -k * 1.015;
      yaw = mix(nearest(yaw, hint), hint, s.hearth);
    }
    aim.set(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch));
    aim.lerp(r, s.resting).normalize();
    across.set(0, -1, 0).lerp(normalDown, s.resting);
    project(across, aim);
    frame(orient, aim, across).multiply(rest.frame).normalize();
    if (!have) hand.copy(orient);
    else {
      const difference = orient.angleTo(s.aim);
      const approach = 1 - (1 - s.press) * exp(-dt * mix(54, 29, elevated));
      hand.copy(s.aim).rotateTowards(orient, min(7.12 * dt, difference * approach));
    }
  }

  function update(dt) {
    const shoulder = s.shoulderAt.subVectors(s.shoulder, s.clavicle).applyQuaternion(turns[n("clavicle")]).add(pos[n("clavicle")]);
    solve(shoulder, dt, true);
    aimHand(dt);
    solve(shoulder, dt, false);
    aimHand(dt);
    solve(shoulder, dt, false);
    last.copy(pole);
    s.aim.copy(hand);
    have = true;
    normal.crossVectors(axis, pole).normalize();
    upper.subVectors(elbow, shoulder).normalize();
    frame(upperTurn, upper, normal).multiply(rest.upperFrame);
    frame(foreTurn, fore, normal).multiply(rest.foreFrame);

    // arm2 is offset from the anatomical line. Restore the elbow position
    // after spreading the twist so the skinned links do not grow and shrink.
    const collar = turns[n("clavicle")];
    base.setFromUnitVectors(point.copy(rest.upper).applyQuaternion(collar), upper).multiply(collar);
    const own = twist(tmp.copy(base).invert().multiply(upperTurn), rest.upper);
    const angle = atan2(sin(own), cos(own));
    set(n("arm1"), base.multiply(tmp.setFromAxisAngle(rest.upper, angle * 0.45)));
    set(n("arm2"), upperTurn);
    const rot = twist(tmp.copy(foreTurn).invert().multiply(hand), rest.fore);
    const turn = atan2(sin(rot), cos(rot));
    place(n("fore1"), elbow, base.copy(foreTurn).multiply(tmp.setFromAxisAngle(rest.fore, turn * 0.2)));
    set(n("fore2"), base.copy(foreTurn).multiply(tmp.setFromAxisAngle(rest.fore, turn * 0.68)));
    place(n("hand"), wrist, hand);
  }
  return { reset, update };
}
