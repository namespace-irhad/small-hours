// Suspension measurements in the palm frame of the walker GLB.
// X across the knuckles toward the thumb, Y out of the back of the hand,
// Z toward the wrist. The curved wire bears on the middle and ring fingers.
// Coil angles below are local flexion in radians, proximal to distal.
import { Quaternion, Vector3 } from "three";
import { REST } from "./rest.js";
import { X, Y, Z, V, atan2, basis, clamp, cos, exp, heavy, sin, smooth, turn } from "./maths.js";

export const gripPose = {
  contact: [-0.00079, -0.05776, -0.11322],
  wire: [-0.2177, -0.1393, -0.1827], // Z Y X
  thumb: [-0.156, -0.379, 0.471], // opposition in palm space
  // Last column fans each finger at the knuckle.
  digits: [
    [0.350, 0.250, 1.014, 0],
    [0.830, 1.1205, 0.8433, 0.0084],
    [0.960, 1.2960, 0.9754, 0.0086],
    [0.870, 1.1745, 0.8839, -0.0065],
    [0.920, 1.2420, 0.9347, -0.0269],
  ],
};

const zyx = ([z, y, x]) => turn(Z, z).multiply(turn(Y, y)).multiply(turn(X, x));

function bindGrip(pose) {
  const r = REST.hands.L;
  const f = V(r.forward).normalize(), d = V(r.down);
  d.addScaledVector(f, -d.dot(f)).normalize();
  const hand = basis(d.clone().cross(f), d.clone().negate());
  const oppose = hand.clone().multiply(zyx(pose.thumb)).multiply(hand.clone().invert());
  const fingers = pose.digits.map((angles, k) => {
    const axis = V(r.curl[k]).normalize();
    const base = turn(axis, angles[0]).multiply(k ? turn(d, angles[3]) : oppose);
    return [base, turn(axis, angles[1]), turn(axis, angles[2])];
  });
  const offset = V(pose.contact).applyQuaternion(hand);
  const rail = hand.multiply(zyx(pose.wire));
  return { offset, rail, inverse: rail.clone().invert(), fingers };
}

// The cage can rotate about the wire inside the fingers. Its centre follows
// gravity and inertia on that arc. Keep a velocity in metres per second, so
// a short pause or a frame of a different length cannot replay displacement.
export function makeLantern(plan, pose = gripPose) {
  const bind = bindGrip(pose);
  const hook = new Vector3(), grip = new Vector3(), at = new Vector3(), was = new Vector3();
  const v = new Vector3(), speed = new Vector3(), offset = new Vector3();
  const rail = new Quaternion(), previous = new Quaternion(), rotation = new Quaternion();
  const frame = new Quaternion(), local = new Quaternion(), pivot = new Vector3();
  const yaw = heavy(), length = 0.176;
  let placed = false, tilt = 0;

  function hang(dt, wrist, hand, stand = 0) {
    grip.copy(bind.offset).applyQuaternion(hand).add(wrist);
    rail.copy(hand).multiply(bind.rail);
    if (!placed || !dt) {
      if (!placed) {
        tilt = 0;
        v.set(0, 0, 0);
      }
      rotation.copy(rail).multiply(local.setFromAxisAngle(X, tilt));
      at.set(0, -length, 0).applyQuaternion(rotation).add(grip);
      was.copy(at);
      placed = true;
    } else {
      const steps = Math.ceil(dt * 125 - 1e-6) || 1;
      const h = dt / steps, drag = 1 - exp(-plan.damping * h);
      speed.subVectors(grip, hook).divideScalar(dt);
      for (let i = 1; i <= steps; i++) {
        pivot.lerpVectors(hook, grip, i / steps);
        frame.slerpQuaternions(previous, rail, i / steps);
        was.copy(at);
        v.lerp(speed, drag);
        v.y -= 9.81 * h;
        offset.copy(at).addScaledVector(v, h).sub(pivot).applyQuaternion(local.copy(frame).invert());
        // Beyond 15° of travel relative to the hand the shaft would catch
        // the small finger. His grip arrests it before that point.
        const desired = atan2(-offset.z, -offset.y);
        const free = tilt + clamp(desired - tilt, -3.15 * h, 3.15 * h);
        // His fingers damp the swing just before the tin can rock on its rim.
        const close = smooth(0.50, 0.945, stand);
        const brace = close === 1 ? 1 : 1 - exp(-h * 22 * close / (1 - close));
        offset.set(0, -1, 0).applyQuaternion(local);
        const plumb = atan2(-offset.z, -offset.y);
        const travel = clamp(free - plumb, -0.295, 0.295);
        tilt = clamp(plumb + travel * (1 - brace), -0.26, 0.26);
        rotation.copy(frame).multiply(local.setFromAxisAngle(X, tilt));
        at.set(0, -length * cos(tilt), -length * sin(tilt)).applyQuaternion(frame).add(pivot);
        v.subVectors(at, was).divideScalar(h);
      }
    }
    hook.copy(grip);
    previous.copy(rail);
  }

  return {
    hook, grip, at, was, turn: rotation, v, yaw, long: length, fingers: bind.fingers,
    get tilt() { return tilt; },
    reset(heading) {
      placed = false;
      yaw.x = heading;
      yaw.v = 0;
    },
    aim(angle, pitch) {
      return turn(Y, angle).multiply(turn(X, pitch)).multiply(bind.inverse);
    },
    wrist(goal, aim) {
      return goal.clone().sub(offset.copy(bind.offset).applyQuaternion(aim));
    },
    hang,
  };
}

// Find a reachable path for the light on this side of the body. Probe a
// fan from the centre of the stance, including a margin for the wrist and
// swinging tin. Keep the hook clear of his thigh even under a low lintel.
export function lampPath(room, plan) {
  const arc = heavy(), reach = heavy();
  let stand = null;
  function reset() {
    arc.x = arc.v = reach.x = reach.v = 0;
    stand = null;
  }
  function guide(goal, dt, x, z, y, angle, spread, extension) {
    let best = 0, score = Infinity;
    const cast = (yaw, r) => room.sweep(x, z, -sin(yaw), -cos(yaw), extension, r, y - 0.265, y + 0.115);
    if (room.nearby.length) {
      for (let i = 0; i <= 22; i++) {
        const delta = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1;
        if (spread + delta < 0.012 || spread + delta > 1.24 || delta > 0.65) continue;
        const radius = cast(angle + spread + delta, 0.173);
        const short = Math.max(0, 0.50 - radius);
        const cost = (extension - radius) ** 2 + 5.1 * short ** 2 +
          0.23 * delta ** 2 + 0.035 * (arc.x - delta) ** 2;
        if (cost < score) {
          score = cost;
          best = delta;
        }
        if (cost === 0) break;
      }
    }
    arc.go(best, 0.20, dt, 1.05);
    const yaw = angle + spread + arc.x;
    const limit = cast(yaw, 0.153);
    const radius = reach.go(Math.max(0.28, limit), 0.106 * plan.armLag, dt);
    return goal.set(x - radius * sin(yaw), y, z - radius * cos(yaw));
  }
  // A peer brings the tin to rest on its base. Choose a reachable place
  // before the hand comes down, then keep it in the room frame. With no
  // clear patch available, keep holding the light above the obstruction.
  function ground(cur, down) {
    if (!down) stand = null;
    else if (stand == null) {
      stand = false;
      const y = cur.heading;
      for (const [out, ahead] of [[0.254, 0.833], [0.218, 0.807], [0.31, 0.788], [0.278, 0.74]]) {
        const dx = -out * cos(y) - ahead * sin(y), dz = out * sin(y) - ahead * cos(y);
        const r = Math.hypot(dx, dz);
        if (room.sweep(cur.x, cur.z, dx / r, dz / r, r, 0.106, 0.001, 0.69) < r) continue;
        // Lowest point of the original tin is 228.39 mm below its hook.
        stand = { point: new Vector3(cur.x + dx, 0.2287, cur.z + dz), yaw: y + (out - 0.348) * 1.8 };
        break;
      }
    }
    return stand;
  }
  return { reset, guide, ground, reach, arc };
}
