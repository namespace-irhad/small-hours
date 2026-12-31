// A foot is planted at its heel or ball, or in transit to the next support.
// The simulation owns the path. Only the feet and the carried weight follow.
import { PI, abs, clamp, cos, exp, heavy, hypot, max, min, mix, sin, smooth, softer, wrap } from "./maths.js";
import { passOutside, stridePlan } from "./stride.js";

const right = h => [cos(h), -sin(h)], ahead = h => [-sin(h), -cos(h)];
function home(f, x, z, h, half, on) {
  const r = right(h), a = ahead(h);
  return {
    x: x + r[0] * f.k * half + a[0] * on,
    z: z + r[1] * f.k * half + a[1] * on,
    yaw: h - f.k * (0.05 + 0.02 * f.limp),
  };
}

export function makeGait(random, plan = stridePlan()) {
  const foot = k => ({ k, x: 0, z: 0, yaw: 0, y: 0, pitch: 0, toes: 0, swing: null, off: heavy(), landed: 9, limp: k > 0 ? 1 : 0 });
  const g = {
    feet: [foot(-1), foot(1)], plan, ball: plan.ball, weight: heavy(), want: 0,
    last: 1, wait: 0, steps: [], standing: true, still: 0, rest: 0, nextRest: 5, wide: 0,
  };
  const { length, time, resting, walking } = plan;
  const jitter = () => random() * 2 - 1;
  g.place = (x, z, h) => {
    for (const f of g.feet) {
      Object.assign(f, home(f, x, z, h, resting, g.ball - 0.03 * f.k), {
        swing: null, y: 0, pitch: 0, toes: 0, landed: 9, strike: 0,
      });
      f.off.x = f.off.v = 0;
    }
    g.steps.length = 0;
    g.weight.x = g.want = -0.3;
    g.weight.v = g.wait = g.still = g.wide = g.rest = 0;
    g.standing = true;
    g.nextRest = 5;
    g.last = 1;
  };

  // s: path, heading and their derivatives. A held action keeps the feet
  // in place, letting a step that is already under way finish first.
  g.tick = (dt, s, hold) => {
    const going = s.speed > 0.03, turning = abs(s.spin) > 0.06;
    const [a, b] = g.feet, air = a.swing ? a : b.swing ? b : null;
    const quick = clamp((s.speed - 0.45) / 0.3);
    const spinny = clamp(abs(s.spin) / 0.6) * (1 - clamp(s.speed / 0.3));
    const urgent = max(quick, spinny);
    for (const f of g.feet) f.landed += dt;

    // Integrate only as far as the forecast stop. Without this bound a
    // trailing foot tries to walk through the last plant while braking.
    const later = t => {
      const braking = s.push < -0.02;
      const q = braking ? min(t, s.speed / -s.push) : t;
      const v = braking ? max(0, s.speed + s.push * q) : max(s.speed, min(0.45, s.speed + max(0, s.push) * q));
      const d = (s.speed + v) * q * 0.5;
      const h = s.heading + (turning ? s.spin * t : 0);
      const m = ahead((s.heading + h) * 0.5);
      return { x: s.x + m[0] * d, z: s.z + m[1] * d, h, v };
    };
    const goal = (f, w) => {
      const p = later(max(0, w.T - w.t));
      const stance = time * mix(0.94, 0.71, quick) * 2 - w.T;
      const half = mix(resting, walking, smooth(0.05, 0.3, p.v)) + 0.05 * g.wide;
      const on = g.ball + p.v * stance * 0.5 * w.long * (f.limp ? 0.91 : 1.03) - 0.03 * f.k * smooth(0.10, 0, p.v);
      const target = home(f, p.x, p.z, p.h + s.spin * 0.25 * spinny, half + w.side, on);
      target.yaw += w.yaw;
      passOutside(target, f === a ? b : a, f.k);
      return target;
    };
    const off = f => {
      const o = home(f, s.x, s.z, s.heading, resting + 0.05 * g.wide, g.ball - 0.03 * f.k);
      const dx = f.x - o.x, dz = f.z - o.z, m = ahead(s.heading), r = right(s.heading);
      return { on: dx * m[0] + dz * m[1], side: (dx * r[0] + dz * r[1]) * f.k, yaw: wrap(f.yaw - o.yaw) };
    };

    if (!air) {
      let next = null;
      g.wait += dt;
      if (going || turning) {
        const A = off(a), B = off(b);
        next = g.last > 0 ? a : b;
        if (g.standing) {
          // Lead with the sound leg, unless the wrapped foot is well behind.
          next = turning && !going ? (s.spin > 0 ? a : b) : B.on < A.on - 0.04 ? b : a;
        }
        if (!going) {
          const o = off(next);
          if (abs(o.yaw) < 0.12 && abs(o.on) < 0.07) {
            const e = next === a ? b : a, q = off(e);
            next = abs(q.yaw) > 0.16 || abs(q.on) > 0.1 ? e : null;
          }
        }
        if (next && going && !g.standing && off(next).on > 0.05 - s.speed * 0.1) next = null;
      } else if (g.wait > 0.12) {
        // Bring an outlying heel back under him at rest.
        const bad = f => {
          const o = off(f);
          return max(abs(o.on) / 0.12, max(-o.side / 0.05, o.side / 0.095), abs(o.yaw) / 0.26);
        };
        const x = bad(a), y = bad(b);
        if (max(x, y) > 1) next = x > y ? a : b;
      }
      if (hold) next = null;
      if (next) {
        g.still = 0;
        g.want = -next.k;
        const over = g.weight.x * -next.k;
        const shift = time * (g.standing ? 0.55 : mix(0.30, 0.20, urgent));
        if (g.wait > shift && over > 0.42) {
          const period = time * mix(mix(0.64, 0.50, quick), 0.46, spinny);
          const T = period * (next.limp ? 0.93 : 1.03) * (1 + 0.055 * jitter());
          next.swing = {
            t: 0, T, long: 1 + 0.06 * jitter(), side: 0.009 * jitter(), yaw: 0.035 * jitter(),
            x: next.x, z: next.z, yaw0: next.yaw, pitch: next.pitch,
            high: length * plan.lift * (next.limp ? 0.012 + 0.008 * random() : 0.027 + 0.012 * random()),
            to: null, drive: 0,
          };
          g.last = next.k;
          g.standing = false;
        }
      } else {
        g.still += dt;
        if (g.still > 0.5) g.standing = true;
        if (g.still > g.nextRest && !hold) {
          g.rest = g.rest < 0 ? 0.35 : -0.5;
          g.nextRest = g.still + 5 + 7 * random();
        }
        if (g.still > 0.3) g.want = hold ? hold.weight : g.rest;
        if (!going && !turning) g.wait = min(g.wait, 1);
      }
    } else {
      const w = air.swing;
      w.t += dt;
      const u = min(1, w.t / w.T), o = goal(air, w);
      if (!w.to) w.to = o;
      else {
        const k = (1 - exp(-dt * 9)) * smooth(0.94, 0.56, u);
        w.to.x += (o.x - w.to.x) * k;
        w.to.z += (o.z - w.to.z) * k;
        w.to.yaw += wrap(o.yaw - w.to.yaw) * k;
      }
      const q = softer(clamp((u - 0.06) / 0.94) ** 1.08);
      air.x = mix(w.x, w.to.x, q);
      air.z = mix(w.z, w.to.z, q);
      air.yaw = w.yaw0 + wrap(w.to.yaw - w.yaw0) * softer(u);
      passOutside(air, air === a ? b : a, air.k, smooth(0, 0.22, u) * smooth(1, 0.78, u));

      // Early swing: flex at the hip and fold the shin in body.js. Both
      // contributions ease to zero before the contact solve takes over.
      const far = hypot(w.to.x - w.x, w.to.z - w.z);
      const size = clamp(0.39 + far / length, 0.48, 1);
      const lift = softer(min(1, u * 1.55)) * softer(min(1, (1 - u) * 1.25));
      air.y = w.high * size * 1.8 * lift;
      w.drive = plan.kneeLead * size * (air.limp ? 0.041 : 0.073) * softer(u / 0.33) * softer((0.90 - u) / 0.57);
      const down = -(air.limp ? 0.038 : 0.15) * smooth(0.10, 0.40, far);
      air.pitch = w.pitch * (1 - softer(u / 0.68)) + down * softer((u - 0.46) / 0.54)
        + 0.15 * size * sin(min(1, u / 0.5) * PI) ** 2 * smooth(0, 0.10, far);
      air.toes = sin(u * PI);
      g.want = mix(-air.k, air.k * 0.27, smooth(0.55, 1, u));
      if (u >= 1) {
        air.swing = null;
        air.y = air.toes = air.landed = 0;
        air.strike = air.pitch;
        air.off.x = air.off.v = 0;
        g.wait = g.still = 0;
        g.steps.push({
          x: air.x, z: air.z, foot: air.k < 0 ? "left" : "right",
          force: clamp((air.limp ? 0.5 : 0.75) * (0.55 + 0.5 * far + 0.5 * quick)),
          scrape: air.limp ? clamp(0.35 + far) : 0.08,
        });
      }
    }
    g.weight.go(g.want, going || turning ? mix(0.27, 0.2, urgent) : hold ? 0.5 : 0.7, dt, 0.95);
    for (const f of g.feet) if (!f.swing) {
      const o = off(f);
      const lift = going || g.still < 0.4 ? smooth(0.05, 0.33, -o.on) * (0.35 + 0.65 * smooth(0.6, -0.6, g.weight.x * f.k)) * 0.66 : 0;
      f.off.go(lift * plan.roll, 0.09, dt);
      const strike = (f.strike ?? 0) * (1 - softer(f.landed / 0.2));
      f.pitch = strike + f.off.x;
    }
  };
  return g;
}
