// His feet. The rules count how far he has gone since the last step and which foot it was (game.stride,
// player.foot): that is the clock here, so a foot lands at the moment one hears it, and whatever his speed,
// it stands where it stands. A standing foot is one place in the world; only a lifted one moves.
// Learned from Vesper's src/knight/gait.js, for somebody small, quick and barefoot. All in metres.
import { Vector3 } from "three";
const { sin, cos, min, max, abs, PI, atan2, hypot, exp } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrap = (a) => atan2(sin(a), cos(a));
const damp = (x, to, rate, dt) => to + (x - to) * exp(-rate * dt);
// The foot from its ball: how far back the ankle and the heel are, how high the ankle is.
export const FOOT = { ankle: 0.0157, heel: 0.0215, high: 0.0078, ball: 0.00296 };
const WIDE = 0.0145, BACK = 0.005; // where the balls stand: to the side, and ahead of (-) or behind his middle
const vary = (n, k) => { const x = sin(12.9898 * n + 78.233 * k) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };

/// ground(x, z, y): how high the floor is there for a foot that comes from height y, or null where none is.
export function createGait(ground) {
  const feet = [-1, 1].map((side) => ({ side, at: new Vector3(), yaw: 0, from: new Vector3(), to: new Vector3(), fromYaw: 0, lifted: false, timed: 0, time: 0, begun: 0, t: 0, high: 0, heel: 0, toe: 0, wasHeel: 0, wall: 0, since: 9, slid: 0 }));
  let ready = false, foot = 1, was = new Vector3(), hips = 0, still = 9, air = 0, count = 0, dir = new Vector3(0, 0, -1), quick = 0, creep = 0, moving = false, hopping = null, wallFoot = 0, turned = 0, lastYaw = 0;
  const spot = new Vector3(), v = new Vector3();
  // A place near (x, z) with floor under it, looked for from there toward him.
  function stand(x, z, p, out) {
    for (let k = 0; k <= 5; k++) {
      const u = k / 5, X = mix(x, p.x, u), Z = mix(z, p.z, u), h = ground(X, Z, p.y);
      if (h !== null && abs(h - p.y) < 0.034) return out.set(X, h, Z);
    }
    return out.set(mix(x, p.x, 0.5), p.y, mix(z, p.z, 0.5));
  }
  const home = (f, p, yaw, wide = 1, out = spot) => { const x = f.side * WIDE * wide, z = -BACK + f.side * 0.002 * (1 - quick); return out.set(p.x + cos(yaw) * x + sin(yaw) * z, p.y, p.z - sin(yaw) * x + cos(yaw) * z); };
  const lift = (f, begun = 0) => { f.lifted = true; f.begun = begun; f.t = 0; f.from.copy(f.at); f.fromYaw = f.yaw; f.wasHeel = f.heel; f.wasToe = f.toe; f.time = 0; f.gone = undefined; f.over = 0; count++; };
  const land = (f) => { f.lifted = false; f.timed = 0; f.at.copy(f.to); f.since = 0; f.high = 0; };
  function go(f, t) { // along its way, t 0..1
    f.t = t; const e = t * t * (3 - 2 * t), up = f.to.y - f.from.y;
    f.at.lerpVectors(f.from, f.to, e);
    // Up a step first up and then over it, down first over the edge and then down.
    f.at.y = f.from.y + up * (up > 0 ? smooth(0, 0.55, t) : smooth(0.45, 1, t));
    f.high = max(f.arc * sin(PI * t ** 0.85) ** 1.2, (f.over ?? 0) * (1 - t));
    f.yaw = f.fromYaw + wrap(f.toYaw - f.fromYaw) * smooth(0.1, 0.9, t);
  }
  return {
    feet,
    get hips() { return hips; }, get quick() { return quick; }, get moving() { return moving; }, get air() { return air; }, get count() { return count; },
    reset() { ready = false; },
    /// s: { x y z yaw vx vz speed foot stride run heavy low grounded hop climb still }
    update(dt, s) {
      const p = s, speed = hypot(s.vx, s.vz) > 0.02 ? s.speed : min(s.speed, 0.02);
      if (!ready || hypot(p.x - was.x, p.z - was.z) > 0.12 || abs(p.y - was.y) > 0.2) {
        hips = s.yaw; for (const f of feet) { stand(...home(f, p, s.yaw).toArray().filter((_, i) => i !== 1), p, f.at); f.to.copy(f.at); f.yaw = f.toYaw = s.yaw; f.lifted = false; f.timed = f.high = f.heel = f.toe = 0; }
        ready = true; foot = s.foot; air = 0; lastYaw = s.yaw;
      }
      was.set(p.x, p.y, p.z); turned = damp(turned, wrap(s.yaw - lastYaw) / max(dt, 1e-4), 12, dt); lastYaw = s.yaw;
      moving = speed > 0.03 && s.grounded && !s.climb && !s.hop && !s.still;
      quick = damp(quick, moving && s.run ? smooth(0.22, 0.45, speed) : 0, 10, dt); creep = damp(creep, s.low, 8, dt);
      if (moving) dir.set(s.vx, 0, s.vz).normalize();
      still = moving ? 0 : still + dt;
      // Going aside he turns his hips and feet half that way, the face stays where he looks.
      let a = 0, back = 0;
      if (moving) { a = wrap(atan2(-dir.x, -dir.z) - s.yaw); if (abs(a) > 1.95) (a = wrap(a + PI)), (back = 1); a = clamp(a * 0.72, -1, 1); }
      hips = s.yaw + (() => { const now = wrap(hips - s.yaw), to = moving ? a : clamp(now, -0.5, 0.5) * exp(-dt * 0), at = damp(now, to, moving ? 9 : 5, dt); return clamp(at, -1.05, 1.05); })();
      // Between two pictures the count goes back to nothing: then it is at its start.
      const LEN = s.run ? 0.15 : s.heavy ? 0.055 : 0.085 - 0.03 * s.low, u = s.foot !== foot ? 0 : clamp(s.stride / LEN);

      if (!s.grounded || s.climb || s.hop) {
        air += dt;
        for (const f of feet) f.lifted = false, f.timed = 0;
        this.above(dt, s);
        foot = s.foot; return feet;
      }
      if (air > 0) { // down again: both come to the floor where they are now
        for (const f of feet) { stand(f.at.x, f.at.z, p, f.to); if (hypot(f.to.x - p.x, f.to.z - p.z) > 0.055) stand(...[home(f, p, hips)].flatMap((q) => [q.x, q.z]), p, f.to); lift(f); f.timed = 0.07 + (f.side > 0 ? 0 : 0.03); f.toYaw = hips; f.arc = 0; }
        air = 0;
      }
      const landed = s.foot !== foot; foot = s.foot;
      if (moving) {
        // How much of two steps a foot is in the air: more than half of it when he runs.
        const share = mix(mix(0.86, 0.8, creep), 1.42, quick), sideways = abs(sin(wrap(atan2(-dir.x, -dir.z) - hips)));
        for (const f of feet) {
          const mine = f.side === foot, left = mine ? 1 - u : 2 - u;
          if (landed && !mine && f.lifted && !f.timed) { go(f, 1); land(f); continue; }
          if (f.timed) { // a small step he was making anyway: let it end, unless it is this one's turn
            if (left > share) { f.time += dt; const t = clamp(f.time / f.timed); go(f, t); if (t === 1) land(f); continue; } f.timed = 0; f.begun = clamp(1 - left / share, 0, 0.9); f.from.copy(f.at); f.fromYaw = f.yaw; f.t = 0; f.over = f.high; f.gone = undefined;
          }
          // Its time has come, or he has gone so far that the leg would not reach.
          if (!f.lifted && ((left < share && f.since > 0.03) || (!mine && hypot(f.at.x - p.x, f.at.z - p.z) > mix(0.058, 0.05, quick)))) lift(f, min(0.92, 1 - left / share));
          if (!f.lifted) continue;
          // Walking turns into running in the middle of a step: from here on it goes the new way.
          const gone = 1 - left / share; if (f.gone !== undefined && gone < f.gone - 0.001) (f.begun = min(0.92, gone)), f.from.copy(f.at), (f.from.y = f.at.y), (f.fromYaw = f.yaw), (f.over = f.high); f.gone = gone;
          const t = clamp((gone - f.begun) / (1 - f.begun)), far = left * LEN;
          // Where he will be when it lands, and the foot a part of a step ahead of him.
          const lead = LEN * mix(mix(0.42, 0.5, back), 0.25, quick) * (1 + 0.1 * sideways), narrow = mix(mix(0.72, 1, sideways), 0.45, quick) + 0.25 * creep;
          home(f, p, hips + turned * 0.05, narrow, spot); const n = count + f.side;
          spot.x += dir.x * (far + lead) + 0.0012 * vary(n, 1); spot.z += dir.z * (far + lead) + 0.0012 * vary(n, 2);
          stand(spot.x, spot.z, { x: p.x + dir.x * far, y: p.y, z: p.z + dir.z * far }, spot);
          { const x = spot.x - p.x - dir.x * far, z = spot.z - p.z - dir.z * far, l = hypot(x, z); if (l > 0.05) (spot.x -= x * (1 - 0.05 / l)), (spot.z -= z * (1 - 0.05 / l)); }
          if (t < 0.02 || f.to.lengthSq() === 0) f.to.copy(spot); else f.to.lerp(spot, t > 0.93 ? 0.3 : 1 - exp(-dt * 30));
          f.toYaw = hips - f.side * mix(0.13, 0.03, quick);
          f.arc = (mix(mix(0.0075, 0.0105, creep), 0.017, quick)) * (1 + 0.12 * vary(n, 3)) * (1 - 0.3 * back);
          go(f, t);
        }
      } else {
        for (const f of feet) {
          if (f.lifted && !f.timed) { // he has stopped with a foot in the air
            f.timed = 0.13 + 0.05 * f.side * foot; f.time = 0; f.from.copy(f.at); f.fromYaw = f.yaw; f.from.y += f.high * 0; f.begun = 0; f.arc = f.high * 0.8; f.stop = true;
          }
          if (!f.timed) continue;
          f.time += dt; const t = clamp(f.time / f.timed);
          if (t < 0.7) { home(f, p, s.yaw, s.kneel ? 1.2 : 1 + 0.35 * creep); stand(spot.x, spot.z, p, f.to); f.toYaw = s.yaw - f.side * (0.16 + 0.2 * creep); }
          go(f, t); if (t === 1) land(f);
        }
        // Turned or left behind: he steps round, one foot after the other.
        if (!s.still && !feet.some((f) => f.lifted)) {
          const off = feet.map((f) => { home(f, p, s.yaw, 1 + 0.35 * creep); return hypot(f.at.x - spot.x, f.at.z - spot.z) / 0.017 + abs(wrap(f.yaw - s.yaw + f.side * 0.16)) / 0.62; }), w = off[0] > off[1] ? 0 : 1;
          if (off[w] > 1 || (off[w] > 0.55 && still > 0.7 && still < 1.2) || (abs(turned) > 0.6 && off[w] > 0.7)) { const f = feet[w]; lift(f); f.timed = clamp(0.24 - 0.02 * abs(turned), 0.12, 0.24); f.arc = 0.0055 + 0.002 * min(1, off[w] - 0.5); home(f, p, s.yaw + turned * 0.08); stand(spot.x, spot.z, p, f.to); f.toYaw = s.yaw - f.side * 0.16; }
        }
        hips = s.yaw + clamp(wrap((feet[0].yaw + feet[1].yaw + wrap(feet[1].yaw - feet[0].yaw) * 0) / 2 - s.yaw) * 0 + wrap(hips - s.yaw), -0.6, 0.6);
      }
      // How the sole lies: the heel comes up as he goes over the ball of the foot, and lands first in front.
      for (const f of feet) {
        f.since += dt;
        const x = p.x - f.at.x, z = p.z - f.at.z, over = -sin(f.yaw) * x - cos(f.yaw) * z; // how far he is ahead of it
        const balls = 0.42 * creep * (moving ? 1 : 0.75) + 0.3 * quick;
        if (f.lifted) {
          const t = f.t, kick = mix(0.35, 1.15, quick) * (f.timed ? 0.3 : 1) * (back ? 0.4 : 1);
          f.heel = f.wasHeel * (1 - smooth(0, 0.55, t)) + kick * sin(PI * clamp(t / 0.75)) ** 2 + max(balls, back ? 0.78 : 0) * smooth(0.55, 1, t);
          f.toe = f.timed || creep > 0.5 || back ? 0 : mix(0.3, 0.05, quick) * smooth(0.55, 0.95, t);
        } else {
          const push = moving && !back ? mix(1.02, 1.15, quick) * smooth(mix(0.002, 0.004, quick), mix(0.05, 0.046, quick), over) : back ? 0.85 * smooth(0.002, 0.04, over) : 0;
          const beside = abs(cos(f.yaw) * x - sin(f.yaw) * z + f.side * 0.0145), wide = moving ? 0.85 * smooth(0.012, 0.045, beside) : 0;
          f.heel = damp(f.heel, max(balls, push, wide), 45, dt); f.toe = damp(f.toe, back ? 0.62 * smooth(0.004, 0.042, -over) : 0, 30, dt); if (f.toe > 0.02 && back) f.heel = 0;
        }
      }
      return feet;
    },
    // Without floor: a hop up or down, a fall, a wall. Only follows, pose.js says where to.
    above(dt, s) {
      for (const f of feet) {
        const t = s.climb ? 0.1 : 0.06;
        if (s.place) { s.place(f, spot); f.at.lerp(spot, 1 - exp(-dt / (spot.t ?? t))); }
        f.high = 0; f.since = 9; f.yaw += wrap(s.yaw - f.side * 0.12 - f.yaw) * (1 - exp(-dt * 12)); f.heel = damp(f.heel, s.climb ? -0.1 : 0.55, 10, dt); f.toe = damp(f.toe, 0, 10, dt); f.to.copy(f.at);
      }
      hips = s.yaw + wrap(hips - s.yaw) * exp(-dt * 10);
    },
  };
}
