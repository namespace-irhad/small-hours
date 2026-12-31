// The right hand of the lantern walker. Move around the outside of the
// knee before turning the palm down, then transfer weight to the fingers.
import { Quaternion, Vector3 } from "three";
import { propPressure } from "./pressure.js";
import { X, Y, Z, PI, atan2, basis, clamp, cos, drift, exp, heavy, max, min, mix, sin, smooth, softer, sqrt, turn } from "./maths.js";

// The five pads reach the same plane at a wrist height of 150 mm.
// The thumb has a separate turn at the saddle joint.
export const brace = {
  wrist: 0.15, pitch: -0.4, yaw: 0.285, spread: 0.5, thumb: -0.0959,
  curls: [0, -0.0743, -0.074, -0.0093, 0.06],
};

export function makeReach(arm, pos, room, plan) {
  const palm = basis(arm.down.clone().cross(arm.forward), arm.down.clone().negate());
  const inverse = palm.clone().invert(), length = arm.l1 + arm.l2;
  const forward = new Vector3(), side = new Vector3(), point = new Vector3();
  const line = new Vector3(), away = new Vector3(), p = new Vector3();
  const aim = new Quaternion(), path = new Vector3(), elbow = new Vector3();
  const pressure = propPressure();
  const bend = heavy(), around = heavy(), slideX = heavy(), slideZ = heavy();
  const palmOffset = new Vector3(), palmDir = new Vector3();
  const g = {
    wrist: new Vector3(), aim: new Quaternion(), pole: new Vector3(),
    pressure: pressure.rest, shut: 0, support: 0, reach: 0, plant: 0, thumb: 0, spread: 1,
  };

  function reset() {
    pressure.reset();
    for (const spring of [bend, around, slideX, slideZ]) spring.x = spring.v = 0;
  }

  // Sweep a few stations under the hand past the femur and shin. The wrist
  // can move sideways but must start making space before the knee passes.
  function knee(a, b, rad) {
    line.subVectors(b, a);
    const t = clamp(away.subVectors(point, a).dot(line) / line.lengthSq());
    away.addScaledVector(line, -t);
    const out = away.dot(side), rest = away.lengthSq() - out * out;
    const need = sqrt(max(0, rad * rad - rest)) - out;
    return 0.012 * Math.log1p(exp(need / 0.012)) * smooth(rad * rad, rad * rad * 0.6, rest);
  }

  function passKnee(dt) {
    let distance = 0;
    palmOffset.copy(arm.palmOff).applyQuaternion(g.aim);
    for (const at of [0, 1, 2.1]) {
      point.copy(g.wrist).addScaledVector(palmOffset, at);
      distance = max(distance, knee(pos.thigh_R, pos.shin_R, 0.163), knee(pos.shin_R, pos.foot_R, 0.141));
    }
    g.wrist.addScaledVector(side, around.go(min(distance, 0.19), 0.105, dt));
  }

  function clearDoor(dt, free) {
    const wrist = g.wrist;
    let dx = 0, dz = 0;
    if (free > 0 && room.nearby.length) {
      palmDir.copy(arm.forward).applyQuaternion(g.aim);
      for (const at of [0.045, 0.14, 0.235]) {
        point.copy(wrist).addScaledVector(palmDir, at);
        const radius = at > 0.1 ? 0.085 : 0.068;
        room.slide(p.copy(point), radius, point.y - 0.045, point.y + 0.045);
        if (Math.abs(p.x - point.x) > Math.abs(dx)) dx = p.x - point.x;
        if (Math.abs(p.z - point.z) > Math.abs(dz)) dz = p.z - point.z;
      }
    }
    wrist.x += free * slideX.go(dx, 0.085, dt);
    wrist.z += free * slideZ.go(dz, 0.085, dt);
    if (free && room.nearby.length) {
      // The centre lags a change of direction. Reserve room for the
      // outside knuckles during the last few millimetres of that lag.
      point.copy(wrist).addScaledVector(palmDir, 0.066);
      room.slide(p.copy(point), 0.094, point.y - 0.045, point.y + 0.045);
      wrist.addScaledVector(p.sub(point).clampLength(0, 0.042), free);
    }
  }

  function hand(yaw, pitch, roll = 0) {
    return aim.setFromAxisAngle(Y, yaw).multiply(turn(X, pitch)).multiply(turn(Z, roll)).multiply(inverse);
  }
  function toPalm(target) {
    return path.copy(target).sub(palmOffset.copy(arm.palmOff).applyQuaternion(aim));
  }

  function blend(w, shut, across, ahead, rise, turnBy = w) {
    const high = sin(PI * w) ** 2;
    g.wrist.lerp(path, w).addScaledVector(side, high * across).addScaledVector(forward, high * ahead);
    g.wrist.y += high * rise;
    g.aim.slerp(aim, turnBy);
    g.pole.lerp(elbow, smooth(0.275, 0.72, w));
    g.shut = mix(g.shut, shut, w);
  }

  function floor(cur) {
    // Allow room for the fingertips beyond the heel of the hand.
    const z = room.sweep(cur.x + side.x * 0.18, cur.z + side.z * 0.18,
      forward.x, forward.z, 0.93, 0.124, 0.001, 0.41);
    return new Vector3(cur.x, brace.wrist, cur.z).addScaledVector(side, 0.205)
      .addScaledVector(forward, clamp(z - 0.315, 0.32, 0.602));
  }

  function goal(dt, shoulder, cur, it, cy, tuck, ch) {
    const yaw = cur.heading, hang = arm.hang;
    forward.set(-sin(yaw), 0, -cos(yaw));
    side.set(cos(yaw), 0, -sin(yaw));
    g.wrist.set(0.186 - 0.16 * tuck + hang[1].x, -1, -0.1 - hang[0].x)
      .applyAxisAngle(Y, cy).setLength(length * 0.952).add(shoulder);
    g.wrist.y = 0.327 + 0.06 * Math.log1p(exp((g.wrist.y - 0.327) / 0.06));
    g.aim.setFromAxisAngle(Y, cy + 0.12).multiply(turn(X, hang[0].x * 1.1));
    g.pole.set(0.53 - tuck * 0.25, 0, 0.9).applyAxisAngle(Y, cy);
    g.shut = it.fist ? 0.9 : 0.40 + 0.038 * drift(it.time, 7);
    g.spread = 1;
    g.thumb = 0;
    passKnee(dt);

    const reach = ch("reach", 0.18, 0.91);
    const support = it.short || it.ontoK > 0 ? 0 : ch("peer", 0.22, 0.87);
    const prop = softer(it.ontoK);
    g.support = support;
    g.reach = reach;
    g.plant = max(support, reach, prop);
    if (!support) it.prop = null;

    if (reach) {
      point.subVectors(it.reach, shoulder);
      const along = point.dot(forward);
      const far = smooth(0.29, 0.60, along);
      const raised = smooth(0.46, 1.19, it.reach.y);
      const bearing = atan2(-point.dot(side), max(0.35, along));
      const angle = bend.go(clamp(bearing + 0.13 + 0.22 * raised, -0.74, 1.08), 0.132 * plan.armLag, dt);
      const above = smooth(0.145, 0.365, it.reach.y);
      hand(yaw + angle, mix(-0.13 + 0.065 * it.grip, -0.39, above) + 0.78 * raised,
        -0.235 * smooth(0.046, 0.178, it.reach.y) * (1 - raised));
      toPalm(it.reach);
      path.y += max(0, 0.04 - it.reach.y) + 0.026 * (1 - ch("reach", 0.72, 1));
      path.y += (0.00155 + 0.036 * it.grip) * smooth(0.197, 0.04, it.reach.y);
      const lifting = above * (1 - raised);
      elbow.copy(side).multiplyScalar(0.68 * far + 0.32 * raised - 0.49 * lifting)
        .addScaledVector(forward, -0.84 + 0.74 * far).setY(-0.57 - 0.49 * raised - 0.27 * lifting);
      blend(reach, mix(0.025 + 0.12 * above, 0.89, it.grip), 0.145, 0.22, 0.08,
        ch("reach", 0.27, 0.957));
      const pass = sqrt(reach) * (1 - reach) ** 2;
      g.wrist.addScaledVector(side, 0.10 * pass).addScaledVector(forward, 0.19 * pass);
      g.wrist.y += 0.115 * pass * (1 - far);
      g.pole.addScaledVector(side, 0.94 * pass).addScaledVector(forward, 1.1 * pass);
      g.pole.y += 0.5 * pass;
    } else bend.go(0, 0.18, dt);
    if (support) {
      it.prop ??= floor(cur);
      path.copy(it.prop);
      hand(yaw + brace.yaw, brace.pitch);
      elbow.copy(side).multiplyScalar(0.80).addScaledVector(forward, 0.49).setY(0.38);
      blend(support, 0.04, 0.085, 0.168, 0.128, softer(support));
      g.thumb = brace.thumb * support;
      g.spread = mix(1, brace.spread, support);
    }
    if (prop) {
      pressure.contact(it.ontoAt, prop, point);
      hand(yaw + 0.49, pressure.rest.pitch, pressure.rest.roll);
      toPalm(point);
      const approaching = it.onto != null;
      elbow.copy(side).multiplyScalar(0.82).addScaledVector(forward, -0.28).setY(-0.48);
      // Bring the heel of the hand up outside the rim. On release lead
      // with the elbow until all five tips are clear of the table edge.
      const turnBy = smooth(approaching ? 0.23 : 0.06, approaching ? 0.94 : 0.66, it.ontoK);
      const freeY = g.wrist.y;
      blend(prop, 0.18, approaching ? 0.075 : 0.154, -0.035, 0, turnBy);
      const clear = smooth(0.06, approaching ? 0.68 : 0.56, it.ontoK);
      const lift = approaching ? 0.12 : 0.20;
      g.wrist.y = mix(freeY, path.y, clear) + lift * clear * (1 - smooth(0.48, 1, it.ontoK));
      const away = sqrt(prop) * (1 - prop) ** 2;
      g.wrist.addScaledVector(side, (approaching ? 0.08 : 0.36) * away);
      g.pole.addScaledVector(side, 0.62 * away);
    } else pressure.reset();
    if (it.hasBraced && !it.onto && it.act === "peer") {
      const clear = smooth(0.15, 0.39, it.g) * smooth(0.60, 0.27, it.ontoK);
      g.wrist.addScaledVector(side, 0.092 * clear).addScaledVector(forward, 0.085 * clear);
      g.pole.addScaledVector(side, 0.52 * clear);
    }
    clearDoor(dt, 1 - g.plant);
    return g;
  }
  return { reset, goal, across: palm, pressure };
}
