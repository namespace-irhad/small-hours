// A place in the world for each foot. The game gives us its distance since
// the last audible step. Timed steps are only for turning and settling.
// The foot in support never chases the character's centre or the camera.
import { Vector3 } from "three";
import { PI, abs, approach, atan2, clamp, cos, damp, exp, hypot, leg, max, min,
  mix, sin, smooth, stepLength, thiefPlan, wrap } from "./motion.js";
export { FOOT } from "./sole.js";
export { wrap };

const variation = (n, k) => sin(n * 917.361 + k * 63.22) * 0.5 + sin(n * 88.9 + k * 11.702) * 0.5;
const foot = side => ({
  side, at: new Vector3(), from: new Vector3(), to: new Vector3(), contact: new Vector3(),
  yaw: 0, fromYaw: 0, toYaw: 0, lifted: false, landed: false, timed: 0, time: 0,
  begun: 0, t: 0, high: 0, heel: 0, toe: 0, wall: 0, since: 9, arc: 0,
  angle: 0, fromAngle: 0, over: 0, reason: "", fresh: true,
  span: 0, startSpan: 0, lead: 0, startLead: 0,
  wasHeel: 0, wasToe: 0, slid: 0, hold: null, solved: 0,
  prev: new Vector3(), velocity: new Vector3(), initial: new Vector3(),
});

export function createGait(ground = () => 0, plan = thiefPlan()) {
  const feet = [foot(-1), foot(1)];
  const was = new Vector3(), dir = new Vector3(0, 0, -1), point = new Vector3();
  const root = new Vector3(), spot = new Vector3(), turns = [0, 0];
  let ready = false, next = 1, hips = 0, still = 0, air = 0, count = 0;
  let quick = 0, creep = 0, moving = false, backwards = 0, sideways = 0;
  let spin = 0, lastYaw = 0, heading = 0, speed = 0, previous = 0;
  let phase = 0, length = 0, share = 0, stopping = 0, load = 0;
  let prep = 0, firstPhase = 0, outer = false, reversing = false;

  // The centre, heel and toe must be on the same tread where possible.
  // Search back towards the supported root before giving up at an edge.
  function stand(x, z, p, yaw, out) {
    const dx = sin(yaw), dz = cos(yaw);
    let fallback = false;
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, px = mix(x, p.x, u), pz = mix(z, p.z, u);
      const h = ground(px, pz, p.y);
      if (h == null || abs(h - p.y) > 0.0211) continue;
      if (!fallback) {
        out.set(px, h, pz);
        fallback = true;
      }
      const heel = ground(px + 0.018 * dx, pz + 0.018 * dz, h);
      const toe = ground(px - 0.006 * dx, pz - 0.006 * dz, h);
      if (heel != null && toe != null && abs(heel - h) < 0.002 && abs(toe - h) < 0.002) return out.set(px, h, pz);
    }
    if (!fallback) out.set(mix(x, p.x, 0.5), p.y, mix(z, p.z, 0.5));
    return out;
  }

  function home(f, p, yaw, active, out) {
    if (!active && p.work?.brace === f.side && !moving) {
      const x = p.work.spread * f.side, z = -p.work.step;
      return out.set(p.x + cos(yaw) * x + sin(yaw) * z, p.y, p.z - sin(yaw) * x + cos(yaw) * z);
    }
    const width = active
      ? mix(mix(0.138, 0.115, quick), 0.188, sideways) + load * 0.018
      : 0.181 + 0.012 * load;
    const x = f.side * leg * (width + creep * 0.05) * plan.track;
    const z = leg * mix(-0.068, 0.218, creep) + f.side * (active ? 0 : 0.00175);
    return out.set(p.x + cos(yaw) * x + sin(yaw) * z, p.y, p.z - sin(yaw) * x + cos(yaw) * z);
  }

  function reset() {
    ready = moving = reversing = false;
    prep = firstPhase = 0;
    outer = false;
    air = count = still = quick = creep = backwards = sideways = spin = speed = previous = phase = stopping = load = 0;
    dir.set(0, 0, -1);
    for (const f of feet) {
      f.lifted = f.landed = false;
      f.since = 9;
      f.timed = f.time = f.t = f.begun = f.high = f.arc = f.heel = f.toe = f.angle = f.over = 0;
      f.reason = "";
      f.span = f.startSpan = f.lead = f.startLead = 0;
      f.wall = 0;
      f.hold = null;
      f.solved = 0;
      f.fresh = true;
      f.velocity.set(0, 0, 0);
    }
  }
  function place(s) {
    reset();
    hips = heading = lastYaw = s.yaw;
    next = s.foot;
    creep = clamp(s.low);
    load = s.load ?? 0;
    for (const f of feet) {
      home(f, s, hips, false, spot);
      f.yaw = f.toYaw = hips - f.side * (0.13 + 0.19 * creep);
      stand(spot.x, spot.z, s, f.yaw, f.at);
      f.to.copy(f.at);
      f.contact.copy(f.at);
    }
    ready = true;
  }

  function depart(f, reason, time = 0, begun = 0) {
    // Retarget the remaining path without restarting the knee lead or
    // changing how much of the body this shoe can support in a tick.
    f.startSpan = f.lifted ? f.span : 0;
    f.startLead = f.lifted ? f.lead : time ? 0.025 : 0.082;
    if (!f.lifted) count++;
    if (f.lifted && time) f.initial.copy(f.velocity).setY(0).clampLength(0, 1.34);
    else f.initial.set(0, 0, 0);
    f.lifted = true;
    f.time = f.t = 0;
    f.timed = time;
    f.begun = begun;
    f.reason = reason;
    f.from.copy(f.at);
    f.fromYaw = f.yaw;
    f.fromAngle = f.angle;
    f.wasHeel = f.heel;
    f.wasToe = f.toe;
    f.over = f.high;
    f.arc = 0;
    f.bend = 0;
  }
  function land(f) {
    f.at.copy(f.to);
    f.toYaw = f.yaw;
    f.since = f.timed = f.high = f.over = 0;
    f.t = f.span = 1;
    f.lifted = false;
    f.landed = true;
  }

  function swing(f, t, dt) {
    f.time += dt;
    f.t = clamp(t);
    const u = f.t;
    f.span = mix(f.startSpan, 1, u);
    f.lead = mix(f.startLead, f.timed ? 0.025 : 0.082, smooth(0, 0.75, u));
    // In a long stride bring the rear ankle through sooner and avoid
    // reaching beyond the landing point before the toes touch.
    const ramp = 0.121, a = min(u, 1 - u);
    const v = a < ramp ? a * a / (2 * ramp * (1 - ramp)) : (a - ramp / 2) / (1 - ramp);
    const e = mix(smooth(0, 1, u), u < 0.5 ? v : 1 - v, f.timed ? 0 : quick);
    const up = f.to.y - f.from.y, wave = sin(PI * u);
    f.at.lerpVectors(f.from, f.to, e);
    if (f.timed) f.at.addScaledVector(f.initial, f.timed * u * (1 - u) ** 2);
    f.at.y = f.from.y + up * (up > 0 ? smooth(0, 0.376, u) : smooth(0.742, 1, u));
    f.high = f.arc * wave * wave + f.over * (1 - e);
    const swivel = f.fromYaw + wrap(f.toYaw - f.fromYaw) * smooth(0.04, 0.96, u);
    const follow = hips + clamp(wrap(swivel - hips), -1.091, 1.091);
    f.yaw += clamp(wrap(follow - f.yaw), -12 * dt, 12 * dt);
    const bump = f.bend * wave * wave * f.side;
    f.at.x += cos(hips) * bump;
    f.at.z -= sin(hips) * bump;
  }

  // Predict where the ball will touch. Approach in the new direction,
  // then commit to the spot through the last part of swing. A brake
  // shortens the destination instead of restarting the arc.
  function aim(f, s, remaining, t, dt) {
    const distance = length * remaining * (1 - stopping * 0.82) * (1 - 0.16 * sideways ** 2);
    const ahead = min(0.27, distance / max(0.07, speed));
    const yaw = hips + clamp(spin * ahead + wrap(heading - hips) * smooth(0, 0.125, ahead), -1.05, 1.05);
    const rise = s.run && !s.heavy ? 1 : quick;
    const immediate = f.reason === "gather";
    const landing = length * mix(mix(0.454, 0.505, backwards), immediate ? 0.213 : 0.306, rise);
    const lead = landing * (1 - stopping * 0.86) * (prep && outer ? 0.64 : 1) * (1 - 0.12 * sideways ** 2);
    root.set(s.x + dir.x * distance, s.y, s.z + dir.z * distance);
    home(f, root, yaw, true, point);
    const n = f.index;
    point.x += dir.x * lead + 0.0007 * variation(n, 1);
    point.z += dir.z * lead + 0.0007 * variation(n, 2);
    const target = yaw - f.side * (0.125 + 0.18 * creep - 0.085 * quick);
    stand(point.x, point.z, s, target, spot);
    const snap = f.time === 0 ? 1 : (1 - exp(-dt * 27)) * smooth(0.98, 0.68, t);
    f.to.lerp(spot, snap);
    if (f.time === 0 || snap > 0.1) f.to.y = spot.y;
    f.toYaw += wrap(target - f.toYaw) * snap;
    f.arc = leg * mix(mix(0.082, 0.075, creep), 0.167 - 0.057 * creep, quick) *
      (1 + 0.055 * variation(n, 3) - 0.1 * load) * plan.clearance;
    f.bend = leg * (0.041 + 0.065 * sideways + 0.045 * creep);
  }

  // Coming out of a standstill the first beat is still an entire
  // step away. Take a short, silent step first so the rear leg
  // never has to support the whole distance on its own.
  function gather(f, s, dt) {
    if (f.reason !== "gather" || !f.lifted) {
      depart(f, "gather", 0, firstPhase);
      f.index = count;
    }
    const t = clamp((phase - f.begun) / max(0.01, prep - f.begun));
    aim(f, s, max(0, prep - phase), t, dt);
    f.arc *= outer ? 0.46 : 0.56;
    swing(f, t, dt);
    if (t >= 1) {
      land(f);
      firstPhase = prep;
      prep = outer ? 0.617 : 0;
      outer = false;
    }
  }

  function travel(f, s, dt, changed) {
    const mine = f.side === next;
    const remaining = (mine ? 1 : 2) - phase;
    if (changed && !mine && f.lifted && !f.timed) {
      // Letting go of run can halve the rules' stride in a frame.
      // Catch the body where the leading foot really is, with room
      // to decelerate, rather than completing an obsolete long stride.
      if (f.t < 0.69 || f.at.distanceTo(f.to) > leg * max(0.25, 18 * dt)) {
        depart(f, "catch", 0.049);
        f.to.copy(f.from).addScaledVector(dir, min(0.018, speed * 0.08));
        f.toYaw = f.fromYaw;
        stand(f.to.x, f.to.z, s, f.toYaw, f.to);
        return settle(f, s, dt);
      }
      // The last beat can arrive early during a change of speed.
      // Keep the foot within a reachable forward capture distance.
      const dx = f.to.x - s.x, dz = f.to.z - s.z;
      const reach = -sin(hips) * dx - cos(hips) * dz;
      const excess = max(0, reach - leg * mix(0.566, 0.462, creep));
      if (excess > 0.00001) {
        f.to.x += excess * sin(hips);
        f.to.z += excess * cos(hips);
        stand(f.to.x, f.to.z, s, f.toYaw, f.to);
      }
      swing(f, 1, dt);
      land(f);
      return;
    }
    const start = 1 - remaining / share;
    if (f.timed && (start < 0 || f.reason === "catch" || f.reason === "landing" || f.reason === "stop" && stopping > 0.1))
      return settle(f, s, dt);
    if (f.lifted && changed && mine && s.driven === false) return settle(f, s, dt);
    if (stopping > 0.24 && f.lifted && remaining > 0.24 && (f.t > 0.16 || f.timed))
      return settle(f, s, dt);
    if (!f.lifted || f.timed) {
      if (start < 0 || f.since < 0.018) return;
      // Account for the portion of this frame spent in swing. On a
      // short run a 24 Hz frame can already cover a sixth of a step.
      const advance = dt * speed / (length * share);
      depart(f, "stride", 0, clamp(start - advance, 0, 0.86));
      f.index = count;
    }
    const progress = clamp((start - f.begun) / (1 - f.begun));
    // A change of stride mid-arc can make a distance timer run backwards.
    // Keep the progress already made. Retarget the remainder in place.
    if (progress + 0.04 < f.t) {
      depart(f, "stride", 0, min(start, 0.83));
    }
    const u = clamp((start - f.begun) / (1 - f.begun));
    const t = max(f.t, u);
    aim(f, s, remaining, t, dt);
    swing(f, t, dt);
  }

  function settle(f, s, dt) {
    if (!f.timed) {
      const remaining = 1 - f.t;
      depart(f, "stop", clamp(0.11 + 0.13 * remaining, 0.12, 0.24));
      f.arc = leg * 0.036 * remaining;
    }
    const t = clamp((f.time + dt) / f.timed);
    if (f.reason !== "catch" && (t < 0.72 || !f.time)) {
      const yaw = hips + clamp(0.085 * spin, -0.38, 0.38);
      home(f, s, yaw, false, point);
      if (moving && f.reason === "stop") point.addScaledVector(dir, min(0.021, speed * 0.076));
      const target = yaw - f.side * (0.16 + 0.23 * creep);
      stand(point.x, point.z, s, target, spot);
      f.to.copy(spot);
      f.toYaw = target;
    }
    swing(f, t, dt);
    if (t === 1) land(f);
  }

  function turn(s, dt) {
    let busy = false;
    for (const f of feet) if (f.lifted) {
      settle(f, s, dt);
      busy = true;
    }
    if (busy || s.still) return;
    for (const [i, f] of feet.entries()) {
      home(f, s, hips, false, spot);
      const delta = hypot(f.at.x - spot.x, f.at.z - spot.z);
      const angle = abs(wrap(f.yaw - hips + f.side * (0.16 + 0.23 * creep)));
      turns[i] = delta / 0.016 + angle / 0.67;
    }
    const i = turns[0] > turns[1] ? 0 : 1;
    const limit = abs(spin) > 0.55 ? 0.67 : still > 0.54 ? 0.47 : 1;
    if (turns[i] <= limit) return;
    const f = feet[i];
    const brace = s.work?.brace === f.side;
    depart(f, brace ? "brace" : "turn", brace ? s.work.stepTime : clamp(0.219 - 0.027 * abs(spin), 0.125, 0.22));
    f.arc = leg * clamp(0.054 + turns[i] * 0.016, 0.052, 0.106);
    f.bend = leg * 0.038;
    settle(f, s, dt);
  }

  // The ankle and ball of the swinging shoe must both pass outside
  // the planted shoe. Measure across the bisector of the two yaws.
  function pass(f, other) {
    const half = wrap(f.yaw - other.yaw) / 2, yaw = other.yaw + half;
    const c = cos(yaw), s = sin(yaw);
    const x = f.at.x - other.at.x, z = f.at.z - other.at.z;
    const width = f.side * (x * c - z * s);
    const along = abs(x * s + z * c);
    const gap = 0.0142 + max(0, -0.023 * f.side * sin(half)) - width;
    if (gap <= 0 || along >= 0.05) return;
    const amount = min(0.021, gap) * smooth(0.05, 0.017, along) *
      smooth(0, 0.27, f.t) * smooth(1, 0.76, f.t);
    f.at.x += f.side * c * amount;
    f.at.z -= f.side * s * amount;
  }

  function roll(f, s, dt) {
    const dx = s.x - f.at.x, dz = s.z - f.at.z;
    const over = (-sin(f.yaw) * dx - cos(f.yaw) * dz) / leg;
    const low = 0.31 * creep, run = 0.23 * quick;
    let to;
    if (f.lifted) {
      const t = f.t;
      const kick = f.timed ? 0.21 : f.reason === "gather" ? 0.295 : (0.57 + quick * 0.48) * (1 - 0.54 * backwards);
      const forward = sin(PI * clamp(t / 0.82));
      const landing = f.timed ? -low : mix(0.142, -0.19, quick) * (1 - backwards) - 0.39 * backwards - low;
      to = mix(f.fromAngle, landing, smooth(0, 0.86, t)) - kick * forward * forward * plan.heel;
    } else {
      const about = 0.95 * smooth(0.025, 0.636, over);
      const later = moving ? (1 - backwards * 0.31) * about * plan.heel : 0;
      const push = max(low + run, later);
      const touch = f.since < 0.127 ? f.angle * (1 - smooth(0, 0.127, f.since)) : 0;
      to = mix(touch, -push, smooth(0, 0.099, f.since));
    }
    if (f.fresh) f.angle = to;
    else f.angle = approach(f.angle, to, f.lifted ? 15.8 : 12.8, dt);
    f.fresh = false;
    f.toe = max(0, f.angle);
    f.heel = max(0, -f.angle);
  }

  function above(dt, s) {
    for (const f of feet) {
      f.lifted = f.landed = false;
      f.timed = f.high = 0;
      f.since = 9;
      spot.wall = 0;
      spot.hold = spot.pitch = spot.yaw = spot.t = null;
      if (s.place) {
        s.place(f, spot);
        f.at.lerp(spot, spot.t === 0 ? 1 : 1 - exp(-dt / (spot.t ?? 0.052)));
      }
      if (!s.climb && !s.hop && s.place) f.at.y = spot.y;
      f.hold = spot.hold;
      f.wall = spot.wall;
      f.yaw = spot.yaw ?? f.yaw + wrap(s.yaw - f.side * 0.12 - f.yaw) * (1 - exp(-dt * 12));
      f.angle = spot.pitch ?? damp(f.angle, s.climb ? 0.06 : -0.54, 14, dt);
      f.heel = max(0, -f.angle);
      f.toe = max(0, f.angle);
      f.to.copy(f.at);
    }
  }

  function directionOfTravel(dt, s) {
    const delta = wrap(s.yaw - lastYaw);
    spin = damp(spin, clamp(delta / max(0.0001, dt), -6, 6), 14, dt);
    lastYaw = s.yaw;
    previous = speed;
    speed = min(s.speed, hypot(s.vx, s.vz));
    moving = speed > (moving ? 0.022 : 0.032) && s.grounded && !s.climb && !s.hop && !s.still;
    still = moving ? 0 : still + dt;
    const braking = s.driven == null ? speed < 0.172 && previous - speed > dt * 0.21
      : !s.driven && (previous > speed || stopping > 0.1 || quick > 0.52 && !s.run);
    stopping = damp(stopping, moving && braking ? 1 : 0, 22, dt);
    quick = damp(quick, moving && s.run && !s.heavy ? smooth(0.09, 0.32, speed) : 0, 14, dt);
    creep = damp(creep, clamp(s.low), 11, dt);
    load = s.load ?? 0;
    if (moving) dir.set(s.vx, 0, s.vz).normalize();
    const direction = wrap(atan2(-dir.x, -dir.z) - s.yaw);
    const relative = abs(wrap(direction - (hips - s.yaw)));
    if (abs(direction) < 0.97) reversing = false;
    else if (abs(direction) > 2.18) reversing = true;
    else if (abs(relative - PI / 2) > 0.32) reversing = relative > PI / 2;
    const bias = wrap(direction + (reversing ? PI : 0));
    backwards = damp(backwards, moving && reversing ? 1 : 0, 14, dt);
    heading = s.yaw + (moving ? clamp(bias * 0.81, -1.25, 1.25) : 0);
    hips += clamp(wrap(heading - hips) * (1 - exp(-dt * 11)), -4.8 * dt, 4.8 * dt);
    hips = s.yaw + clamp(wrap(hips - s.yaw), -1.31, 1.31);
    if (s.grounded && !s.climb && !s.hop) for (const f of feet) if (!f.lifted) {
      hips = f.yaw + clamp(wrap(hips - f.yaw), -1.078, 1.078);
    }
    sideways = moving ? abs(sin(atan2(-dir.x, -dir.z) - hips)) : 0;
    return direction;
  }

  function nextStep(s, first, walking, distance, direction) {
    const changed = next !== s.foot;
    next = s.foot;
    const before = length;
    length = stepLength(s.run, s.heavy, s.low);
    // On a step the interpolated distance can still be halfway
    // between a full step and zero. Recover the fraction of this
    // tick that fell after contact from the measured root path.
    if (changed) {
      phase = abs(before - length) < 0.008 && s.stride > 0
        ? clamp((phase * before + distance - length) / length, 0, 0.46) : 0;
    } else if (first || !moving) phase = clamp(s.stride / length);
    else {
      // An interpolated pre-contact value may linger after the side
      // changed. Foot travel cannot leap farther than the root did.
      const prior = phase * before;
      const measured = clamp(s.stride, prior, prior + distance * 1.06 + 0.000002);
      phase = clamp(measured / length);
    }
    share = mix(0.955 - 0.057 * creep - 0.024 * load, 1.352 - 0.009 * creep - 0.036 * load, quick);
    if (changed || !moving) prep = firstPhase = 0;
    else if (!walking && phase < 0.17 && air === 0 && !first && length > 0.061) {
      // Stepping sideways, free the outside shoe before crossing the
      // other knee. Otherwise the feet can exchange sides at takeoff.
      firstPhase = phase;
      outer = -sin(direction) * next > 0.64;
      prep = outer ? 0.222 : s.run ? 0.275 : 0.378;
    } else if (walking && length - before > 0.04 && phase < 0.42) {
      // Engaging run lengthens this very step, including midway
      // through a low walk. Replant before the longer stride.
      firstPhase = phase;
      outer = true;
      prep = phase + 0.116;
    }
    return changed;
  }

  function touchDown(s) {
    for (const f of feet) {
      f.wall = 0;
      if (f.hold === "top" && abs(f.at.y - s.y) < 0.003) {
        f.at.y = s.y;
        f.hold = null;
        f.since = 0.11;
      } else {
        depart(f, "landing", f.side > 0 ? 0.073 : 0.098);
        f.arc = 0;
      }
    }
    air = 0;
  }

  function allowRoom(f, s) {
    if (f.lifted || f.landed) {
      // A turn can leave the old target far to the side of the new
      // line of travel. The femur cannot step through the pelvis.
      const width = ((f.at.x - s.x) * cos(hips) - (f.at.z - s.z) * sin(hips)) * f.side;
      const spare = max(0, width - leg * (0.355 + 0.039 * creep));
      const move = spare * smooth(0, 0.38, f.t);
      f.at.x -= f.side * cos(hips) * move;
      f.at.z += f.side * sin(hips) * move;
      // If the destination changes through a corner, keep room for
      // the next support phase. Advance on the current travel line.
      let extra = 0;
      if (moving && f.reason === "stride" && f.t > 0.51 && s.driven && backwards < 0.4) {
        const left = (f.at.x - s.x) * dir.x + (f.at.z - s.z) * dir.z;
        const atLeast = min(0.03, length * 0.358) - 0.024 * creep;
        extra = min(0.014, max(0, atLeast - left)) * smooth(0.51, 0.86, f.t);
        f.at.addScaledVector(dir, extra);
      }
      if (f.landed && (move || extra)) {
        stand(f.at.x, f.at.z, s, f.yaw, f.at);
        f.to.copy(f.at);
      }
    }
    if (f.lifted) {
      // During a brake the body can change stride before the ankle
      // has caught up. Recover the free foot through the hip sooner.
      const x = f.at.x - s.x, z = f.at.z - s.z;
      const rear = x * sin(hips) + z * cos(hips);
      const far = leg * (0.743 + 0.428 * creep);
      const lag = max(0, rear - far) * smooth(0, 0.079, f.t) * smooth(1, 0.77, f.t);
      f.at.x -= sin(hips) * lag;
      f.at.z -= cos(hips) * lag;
      pass(f, feet[f.side < 0 ? 1 : 0]);
    }
  }

  function update(dt, s) {
    const distance = hypot(s.x - was.x, s.z - was.z);
    const first = !ready || distance > 0.12 || abs(s.y - was.y) > 0.2;
    if (first) place(s);
    for (const f of feet) {
      f.prev.copy(f.at);
      f.landed = false;
      f.since += dt;
    }
    was.set(s.x, s.y, s.z);
    const walking = moving;
    const direction = directionOfTravel(dt, s);
    const changed = nextStep(s, first, walking, distance, direction);
    if (!s.grounded || s.climb || s.hop) {
      air += dt;
      above(dt, s);
      return feet;
    }
    if (air > 0) touchDown(s);
    if (!moving) turn(s, dt);
    else if (!prep) for (const f of feet) travel(f, s, dt, changed);
    else {
      // Keep a slow display frame from delaying the second push by
      // one full tick. Process the lead side first on either heading.
      const i = (outer ? next : -next) < 0 ? 0 : 1;
      gather(feet[i], s, dt);
      if (feet[i].landed) {
        const other = feet[1 - i];
        if (prep) gather(other, s, dt);
        else travel(other, s, min(dt, (phase - firstPhase) * length / speed), false);
      }
    }
    for (const f of feet) {
      allowRoom(f, s);
      roll(f, s, dt);
      if (dt > 0) f.velocity.subVectors(f.at, f.prev).divideScalar(dt);
    }
    return feet;
  }
  return {
    feet, reset, update, above,
    get hips() { return hips; }, get quick() { return quick; }, get moving() { return moving; },
    get air() { return air; }, get count() { return count; }, get phase() { return phase; },
    get back() { return backwards; }, get sideways() { return sideways; }, get spin() { return spin; },
    get weight() {
      const u = clamp((phase - firstPhase) / ((prep || 1) - firstPhase));
      return sin(PI * u) * (prep && !outer ? -1 : 1);
    },
    get prep() { return prep; }, get lead() { return next; }, get share() { return share; }, get stopping() { return stopping; },
  };
}
