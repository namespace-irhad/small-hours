// Two rigid segments place the elbow on a circle around shoulder–wrist.
// Prefer the authored pole, steering around knees and jambs and keeping the
// forearm near the direction in which the hand will take weight.
import { Vector3 } from "three";
import { abs, atan2, clamp, cos, max, min, sin, smooth, sqrt } from "./maths.js";

export function elbowGuide(pos, q, room, legs) {
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  function apart(p, end, r, tip) {
    a.subVectors(end, p);
    b.subVectors(tip, r);
    c.subVectors(p, r);
    const aa = a.lengthSq(), bb = b.lengthSq(), ab = a.dot(b);
    const ac = a.dot(c), bc = b.dot(c), D = aa * bb - ab * ab;
    let u = D > 1e-9 ? clamp((ab * bc - bb * ac) / D) : 0;
    const v = bb ? clamp((ab * u + bc) / bb) : 0;
    u = aa ? clamp((ab * v - ac) / aa) : 0;
    return c.addScaledVector(a, u).addScaledVector(b, -v).length();
  }

  const axis = new Vector3(), preferred = new Vector3(), cross = new Vector3();
  const elbow = new Vector3(), crown = new Vector3(), center = new Vector3();
  const along = new Vector3(), lateral = new Vector3(), fore = new Vector3();
  const down = new Vector3(), upper = new Vector3(), point = new Vector3();

  const u = new Vector3(), f = new Vector3(), normal = new Vector3();
  const top = new Vector3(), bottom = new Vector3();
  // Parallel transport an axis from the bind pose to this limb. The
  // remaining turn is axial twist, independent of elbow flexion.
  function twist(axis, hinge, to) {
    return hinge.dot(normal) - hinge.dot(to) * normal.dot(axis) / max(1e-4, 1 + axis.dot(to));
  }

  // A narrow jamb may pass between the elbow and the wrist. Project the
  // middle of the sleeve away along the available arc of the elbow. Keep
  // this local contact out of the angular spring, so repeated short frames
  // cannot accumulate a push. A tangential contact has little leverage.
  const sleeve = new Vector3(), tangent = new Vector3(), poleOut = new Vector3();
  function sleevePole(bend, h, wrist) {
    elbow.copy(center).addScaledVector(bend, h);
    tangent.crossVectors(axis, bend).multiplyScalar(h);
    let angle = 0;
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      point.lerpVectors(elbow, wrist, u);
      room.slide(sleeve.copy(point), 0.061, point.y, point.y);
      sleeve.sub(point);
      const d = sleeve.length();
      if (d < 0.00001) continue;
      const a = (1 - u) * tangent.dot(sleeve) / d;
      const depth = d < 0.006 ? d * d / 0.012 : d - 0.003;
      const delta = depth * a / (a * a + 0.0008);
      if (abs(delta) > abs(angle)) angle = delta;
    }
    return angle ? poleOut.copy(bend).applyAxisAngle(axis, 0.14 * Math.tanh(angle / 0.14)) : bend;
  }

  function guide(s, from, wrist, pole, target, dt) {
    const length = min(from.distanceTo(wrist), (s.l1 + s.l2) * 0.9997);
    const x = (s.l1 ** 2 - s.l2 ** 2 + length ** 2) / (2 * length);
    const h = sqrt(max(0, s.l1 ** 2 - x * x));
    axis.subVectors(wrist, from).normalize();
    center.copy(from).addScaledVector(axis, x);
    preferred.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
    cross.crossVectors(axis, preferred);
    crown.set(0, 0.17, 0).applyQuaternion(q.head).add(pos.head);
    along.copy(s.forward).applyQuaternion(target);
    lateral.copy(s.side).applyQuaternion(target);
    down.set(0, -1, 0).applyQuaternion(q.chest);
    const clavicle = q[s.n("clavicle")];
    u.copy(s.upper).applyQuaternion(clavicle);
    top.copy(s.hinge).applyQuaternion(clavicle);
    f.copy(s.fore).applyQuaternion(target);
    bottom.copy(s.hinge).applyQuaternion(target);

    function cost(angle) {
      elbow.copy(center).addScaledVector(preferred, h * cos(angle)).addScaledVector(cross, h * sin(angle));
      upper.subVectors(elbow, from).normalize();
      fore.subVectors(wrist, elbow).normalize();
      normal.copy(cross).multiplyScalar(cos(angle)).addScaledVector(preferred, -sin(angle));
      const wristBend = max(0, 0.71 - fore.dot(along));
      const wristSide = max(0, abs(fore.dot(lateral)) - 0.44);
      const shoulder = max(0, -0.85 - upper.dot(down));
      let penalty = 0.065 * (wristBend + wristSide) + 0.24 * shoulder;
      penalty += 0.038 * max(0, -twist(u, top, upper));
      penalty += 0.036 * max(0, -twist(f, bottom, fore));
      penalty += 0.22 * max(0, -0.924 - u.dot(upper));
      penalty += max(0, 0.17 - apart(elbow, wrist, pos.head, crown));
      penalty += max(0, 0.155 - apart(from, elbow, pos.head, crown));
      penalty += max(0, 0.201 - apart(elbow, wrist, pos.pelvis, pos.chest));
      for (const leg of legs) {
        penalty += max(0, 0.132 - apart(from, elbow, leg.hip, leg.knee));
        penalty += max(0, 0.134 - apart(elbow, wrist, leg.hip, leg.knee));
        penalty += max(0, 0.117 - apart(elbow, wrist, leg.knee, leg.ankle));
      }
      if (room.nearby.length) {
        // Begin drawing the elbow in before cloth contact. The inner
        // margin is firmer than the approach to the jamb.
        const depth = max(room.gap(elbow, 0.129),
          room.gap(point.lerpVectors(from, elbow, 0.55), 0.114),
          room.gap(point.lerpVectors(elbow, wrist, 0.45), 0.108));
        penalty += 0.39 * depth + 0.79 * max(0, depth - 0.032);
      }
      return penalty + 0.012 * abs(angle);
    }

    let best = cost(0), by = 0;
    if (best > 0.0001 && h > 0.012) {
      for (let i = 1; i <= 20; i++) {
        const angle = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.2;
        if (best < 0.012 * abs(angle)) break;
        const score = cost(angle);
        if (score < best) {
          by = angle;
          best = score;
        }
      }
      // Keep his elbow off the boundary between two discrete directions.
      for (let step = 0.1; step >= 0.024; step /= 2) {
        const base = by;
        for (let i = -1; i <= 1; i += 2) {
          const angle = base + step * i, score = cost(angle);
          if (score < best) {
            by = angle;
            best = score;
          }
        }
      }
    }
    preferred.applyAxisAngle(axis, by);
    const bend = s.bendDir;
    if (!bend) s.bendDir = preferred.clone();
    else if (dt > 0) {
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      const distance = atan2(cross.crossVectors(bend, preferred).dot(axis), bend.dot(preferred));
      const count = Math.ceil(dt * 125 - 1e-6) || 1, tick = dt / count;
      let angle = 0;
      const last = pos[s.n("fore1")];
      const ribs = s.k < 0 && room.nearby.length ? 0.233 - apart(last, wrist, pos.pelvis, pos.chest) : 0;
      const respond = s.k < 0
        ? 1 + 0.71 * smooth(0, 0.064, max(ribs, room.gap(last, 0.142)))
        : 1 + 0.52 * smooth(0, 0.057, room.gap(last, 0.13));
      for (let i = 0; i < count; i++) {
        const push = 265 * respond ** 2 * (distance - angle) - 31 * respond * s.swing;
        s.swing = clamp(s.swing + tick * clamp(push, -45 * respond, 45 * respond), -4.6, 4.6);
        angle += tick * s.swing;
      }
      bend.applyAxisAngle(axis, angle);
    }
    return s.k < 0 && room.nearby.length ? sleevePole(s.bendDir, h, wrist) : s.bendDir;
  }
  return guide;
}
