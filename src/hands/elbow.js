// Two fixed lengths, an elbow travelling round a circle and a little
// give at the collarbone. The endpoints and bind axes are world space.
// A shoulder and a hand both get a say in the elbow's plane.
import { Quaternion, Vector3 } from "three";
import { abs, atan2, clamp, cos, delta, exp, max, min, PI, sin, sqrt } from "../figure/motion.js";
import { REST } from "./rest.js";

const v = () => new Vector3(), q = () => new Quaternion();
const sq = x => x * x;

// The plane normal follows the bend of an arm joint through the
// shortest rotation of its long axis. What remains is axial rotation.
function carried(axis, normal, to, out) {
  const k = normal.dot(to) / max(1e-6, 1 + axis.dot(to));
  return out.copy(normal).addScaledVector(axis, -k).addScaledVector(to, -k);
}

function clearance() {
  const a = v(), b = v(), c = v();
  return function apart(x, y, from, to) {
    a.subVectors(y, x);
    b.subVectors(to, from);
    c.subVectors(x, from);
    const aa = a.lengthSq(), bb = b.lengthSq(), ab = a.dot(b);
    const ac = a.dot(c), bc = b.dot(c), d = aa * bb - ab * ab;
    let u = d > 1e-14 ? clamp((ab * bc - bb * ac) / d) : 0;
    const t = bb ? clamp((ab * u + bc) / bb) : 0;
    u = aa ? clamp((ab * t - ac) / aa) : 0;
    return c.addScaledVector(a, u).addScaledVector(b, -t).length();
  };
}

export function armMotion(hand) {
  const { k, s, l1, l2, upper, fore, f, down } = hand;
  const side = new Vector3(...REST[s].side);
  const hinge = v().crossVectors(fore, upper).normalize();
  const socket = delta("chest", "arm_" + s), anchor = new Vector3(k * 0.013, 0.0305, -0.001);
  const full = sqrt(sq(l1) + sq(l2) + 2 * l1 * l2 * cos(9 * PI / 180));
  const short = sqrt(sq(l1) + sq(l2) + 2 * l1 * l2 * cos(145 * PI / 180));
  const axis = v(), middle = v(), pole = v(), tangent = v(), last = v(), next = v();
  const a = v(), b = v(), plane = v(), pref = v(), normal = v(), check = v(), aim = v();
  const forward = v(), lateral = v(), upArm = v(), upperPlane = v(), lowerArm = v(), lowerPlane = v();
  const u = v(), d = v(), neutral = v(), sag = v();
  const shoulder = v(), collar = v(), elbow = v(), wrist = v(), expected = v(), palm = v();
  const shoulderQ = q(), collarQ = q(), elbowQ = q(), handQ = q(), desiredQ = q(), back = q();
  const arm1 = q(), arm2 = q(), fore1 = q(), fore2 = q(), turn = q(), old = q();
  const previous = q(), trial = q(), swivel = q();
  const away = clearance();
  const pose = { shoulder, collar, elbow, wrist, expected, handQ, collarQ, arm1, arm2, fore1, fore2, d };
  let placed = false, radius = 0, flex = 0, by = 0;

  function length(dt) {
    axis.subVectors(wrist, shoulder);
    let len = axis.length();
    if (len < 1e-7) axis.copy(forward);
    else axis.divideScalar(len);
    const reach = clamp(len, short, full);
    const angle = Math.acos(clamp((reach * reach - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
    // A linear wrist trajectory would snap the elbow straight at
    // full extension. Spend the remaining angle over the next frames.
    by = placed ? clamp(angle, flex - 16.5 * dt, flex + 16.5 * dt) : angle;
    len = by === angle ? reach : sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * cos(by));
    wrist.copy(shoulder).addScaledVector(axis, len);
    const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
    radius = sqrt(max(0, l1 * l1 - x * x));
    middle.copy(shoulder).addScaledVector(axis, x);
  }

  function joint(bend) {
    elbow.copy(middle).addScaledVector(bend, radius);
    u.subVectors(elbow, shoulder).divideScalar(l1);
    d.subVectors(wrist, elbow).divideScalar(l2);
    plane.crossVectors(axis, bend);
  }
  function transport(to, from, a) {
    carried(from, a, to, normal);
    return atan2(check.crossVectors(normal, plane).dot(to), normal.dot(plane));
  }

  function guide(dt, at, frame, load) {
    length(dt);
    // Preferred line starts a little outside the rib cage, closer
    // in with a load and further back as he opens his hands.
    pref.set(k * (0.64 - 0.24 * load), -0.72 - 0.43 * load, 0.39)
      .applyQuaternion(frame).addScaledVector(forward, -0.46);
    pref.addScaledVector(axis, -axis.dot(pref));
    if (pref.lengthSq() < 1e-6) pref.copy(upper).applyQuaternion(frame).addScaledVector(axis, -pref.dot(axis));
    pref.normalize();
    // Parallel transport last frame's pole. A loose sleeve should
    // follow a turn without spinning around a straightened elbow.
    if (placed) {
      pole.copy(next).applyQuaternion(frame);
      pole.addScaledVector(axis, -axis.dot(pole));
      if (pole.lengthSq() < 1e-6) pole.copy(pref);
      else pole.normalize();
    } else pole.copy(pref);
    tangent.crossVectors(axis, pole);
    const ideal = atan2(tangent.dot(pref), pole.dot(pref));
    function cost(x) {
      const c = cos(x), t = sin(x);
      joint(a.copy(pole).multiplyScalar(c).addScaledVector(tangent, t));
      const twist = carried(upArm, upperPlane, u, normal).dot(plane);
      const roll = carried(lowerArm, lowerPlane, d, normal).dot(plane);
      let price = 0.02 * (1 - a.dot(pref)) + 0.019 * (1 - c);
      price += 0.54 * sq(max(0, 0.685 - d.dot(forward)));
      price += 0.77 * sq(max(0, abs(d.dot(lateral)) - 0.412));
      price += 0.29 * sq(max(0, 0.04 - twist)) + 0.24 * sq(max(0, 0.04 - roll));
      price += 0.58 * sq(max(0, -0.88 - neutral.dot(u)));
      if (at) {
        const gap = min(away(elbow, wrist, at.thigh_L, at.shin_L),
          away(elbow, wrist, at.thigh_R, at.shin_R));
        price += 6200 * sq(max(0, 0.0195 - gap));
        price += 6600 * sq(max(0, 0.019 - away(elbow, wrist, at.waist, at.neck)));
        price += 6800 * sq(max(0, 0.018 - away(elbow, wrist, at.neck, at.head)));
      }
      return price;
    }
    const limit = placed ? min(PI, dt * 17) : PI;
    let chosen = 0, lowest = cost(0);
    const test = angle => {
      angle = clamp(angle, -limit, limit);
      const n = cost(angle);
      if (n < lowest) { chosen = angle; lowest = n; }
    };
    test(ideal);
    // Wide search on initial placement. Follow the local minimum
    // thereafter, with a bounded turn per second and a soft centre.
    if (!placed) for (let i = 1; i < 16; i++) test((i - 8) * PI / 8);
    else {
      test(-limit);
      test(limit);
    }
    for (let i = 1, h = min(0.2, limit * 0.5); i <= 3; ++i, h *= 0.5) {
      const x = chosen;
      test(x - h);
      test(x + h);
    }
    last.copy(pole).multiplyScalar(cos(chosen)).addScaledVector(tangent, sin(chosen));
    joint(last);
  }

  function bend() {
    // Clamp flexion and deviation in the hand's own frame. Keep the
    // grasp centre while redistributing a bend into the forearm.
    forward.copy(f).applyQuaternion(handQ);
    lateral.copy(side).applyQuaternion(handQ);
    const y = clamp(d.dot(lateral), -0.523, 0.523);
    const z = down.dot(b.copy(d).applyQuaternion(back.copy(handQ).invert()));
    const t = clamp(atan2(z, d.dot(forward)), -0.815, 0.815);
    const h = sqrt(1 - y * y);
    aim.copy(f).multiplyScalar(h * cos(t)).addScaledVector(down, h * sin(t))
      .addScaledVector(side, y).normalize().applyQuaternion(handQ);
    handQ.premultiply(turn.setFromUnitVectors(aim, d));
    lowerArm.copy(fore).applyQuaternion(handQ);
    lowerPlane.copy(hinge).applyQuaternion(handQ);
    const roll = transport(d, lowerArm, lowerPlane);
    handQ.premultiply(turn.setFromAxisAngle(d, roll - clamp(roll, -1.738, 1.738)));
  }

  function follow(dt, frame) {
    // Measure rotation in the transported hinge frame. Damping just
    // the pole ignores rotation of the shoulder-to-wrist line itself.
    const angle = transport(u, upArm, upperPlane);
    turn.setFromUnitVectors(upArm, u).multiply(shoulderQ);
    trial.setFromAxisAngle(u, angle).multiply(turn);
    if (placed) {
      previous.premultiply(frame);
      if (previous.angleTo(trial) > 13.9 * dt) {
        previous.rotateTowards(trial, 13.9 * dt);
        swivel.copy(previous).multiply(trial.invert());
        trial.copy(previous);
        plane.applyQuaternion(swivel);
        u.applyQuaternion(swivel);
        d.applyQuaternion(swivel);
        last.applyQuaternion(swivel);
        elbow.copy(shoulder).addScaledVector(u, l1);
        wrist.copy(elbow).addScaledVector(d, l2);
        bend();
      }
      handQ.copy(old.rotateTowards(handQ, 16.1 * dt));
    }
    previous.copy(frame).invert().multiply(trial);
    flex = by;
  }

  function solve(want, rig, frame, dt, load, fixed) {
    const { at, q: turns, plan } = rig;
    const chest = turns.chest;
    collar.copy(anchor).applyQuaternion(chest).add(at.chest);
    shoulder.copy(socket).applyQuaternion(chest).add(at.chest);
    wrist.copy(want.p);
    expected.copy(wrist);
    desiredQ.copy(want.q);
    if (placed) {
      old.premultiply(frame);
      desiredQ.copy(turn.copy(old).rotateTowards(desiredQ, 14.6 * dt));
    }
    handQ.copy(desiredQ);
    // The clavicle anticipates the hand, then depresses a little as
    // the palm receives weight. Its travel remains local to the shirt.
    const extent = a.subVectors(wrist, shoulder).length();
    const advance = 0.0084 * plan.scapula;
    const reach = max(0, extent - 0.044);
    const give = advance * (1 - exp(-reach / 0.011));
    b.copy(hand.ahead).applyQuaternion(frame).clampLength(0, 0.003);
    b.addScaledVector(a, give / max(0.0001, extent));
    b.y -= 0.0013 * load;
    sag.lerp(b, placed ? 1 - exp(-dt * 34) : 1);
    shoulder.add(sag.clampLength(0, 0.0105));

    upArm.copy(upper).applyQuaternion(chest);
    upperPlane.copy(hinge).applyQuaternion(chest);
    neutral.set(0, -1, 0).applyQuaternion(chest);
    forward.copy(f).applyQuaternion(handQ);
    lateral.copy(side).applyQuaternion(handQ);
    lowerArm.copy(fore).applyQuaternion(handQ);
    lowerPlane.copy(hinge).applyQuaternion(handQ);
    guide(dt, at, frame, load);
    bend();
    if (fixed > 0 && handQ.angleTo(desiredQ) > 0.002) {
      palm.copy(hand.palm).applyQuaternion(desiredQ).add(expected);
      wrist.lerp(palm.sub(a.copy(hand.palm).applyQuaternion(handQ)), fixed);
      length(dt);
      last.addScaledVector(axis, -axis.dot(last)).normalize();
      joint(last);
      bend();
    }
    shoulderQ.copy(chest);
    follow(dt, frame);
    const swing = transport(u, upArm, upperPlane);
    lowerArm.copy(fore).applyQuaternion(handQ);
    lowerPlane.copy(hinge).applyQuaternion(handQ);
    const roll = transport(d, lowerArm, lowerPlane);
    shoulderQ.setFromUnitVectors(upArm, u).multiply(chest);
    elbowQ.setFromUnitVectors(lowerArm, d).multiply(handQ);
    arm1.setFromAxisAngle(u, swing * 0.46).multiply(shoulderQ);
    arm2.setFromAxisAngle(u, swing * 0.86).multiply(shoulderQ);
    fore1.setFromAxisAngle(d, roll * 0.79).multiply(elbowQ);
    fore2.setFromAxisAngle(d, roll * 0.32).multiply(elbowQ);
    collarQ.setFromUnitVectors(upArm, a.subVectors(shoulder, collar).normalize()).multiply(chest);
    back.copy(frame).invert();
    next.copy(last).applyQuaternion(back);
    old.copy(back).multiply(handQ);
    placed = true;
    return pose;
  }
  return { solve, reset() { placed = false; }, pose };
}
