// Where the feet go. A foot is either planted, and then its ball does not move at
// all, or on its way to where the body will need it. The weight goes over first.
import { abs, clamp, cos, heavy, hypot, max, min, mix, sin, smooth, softer, wrap } from "./maths.js";
const HALF = 0.092, WIDE = 0.128; // half the distance between the feet, walking and standing
export function makeGait(random) {
  const foot = (k) => ({ k, x: 0, z: 0, yaw: 0, y: 0, pitch: 0, toes: 0, swing: null, off: heavy(), landed: 9, limp: k > 0 ? 1 : 0 });
  const g = { feet: [foot(-1), foot(1)], weight: heavy(), want: 0, last: 1, wait: 0, steps: [], standing: true, still: 0, rest: 0, nextRest: 5, wide: 0 };
  const right = (h) => [cos(h), -sin(h)], ahead = (h) => [-sin(h), -cos(h)];
  const home = (f, x, z, h, half, on = 0) => { const r = right(h), a = ahead(h); return { x: x + r[0] * f.k * half + a[0] * on, z: z + r[1] * f.k * half + a[1] * on, yaw: h - f.k * (0.09 + 0.05 * f.limp) }; };
  // The ball of the foot lies this far in front of the point he stands on.
  g.ball = 0.17;
  g.place = (x, z, h) => { for (const f of g.feet) Object.assign(f, home(f, x, z, h, WIDE, g.ball - 0.03 * f.k), { swing: null, y: 0, pitch: 0 }); g.weight.x = g.want = -0.3; g.weight.v = 0; g.standing = true; g.wait = 0; };
  // s: { x, z, heading, speed, spin, push } as they are now; hold: an act keeps the feet where they are.
  g.tick = (dt, s, hold) => {
    const going = s.speed > 0.03, turning = abs(s.spin) > 0.06, [a, b] = g.feet, air = g.feet.find((f) => f.swing), quick = clamp((s.speed - 0.45) / 0.3), spinny = clamp(abs(s.spin) / 0.6) * (1 - clamp(s.speed / 0.3));
    for (const f of g.feet) f.landed += dt;
    // Where he will be in t seconds, if he goes on gaining or losing speed as now.
    const later = (t) => { let d; if (s.push < -0.02) { const stop = s.speed / -s.push, q = min(t, stop); d = s.speed * q + 0.5 * s.push * q * q; } else { const v1 = min(s.push > 0.02 ? max(0.4, s.speed) : s.speed, s.speed + max(0, s.push) * t); d = ((s.speed + v1) / 2) * t; } const h = s.heading + s.spin * t * (turning ? 1 : 0), m = ahead(s.heading + s.spin * t * 0.5); return { x: s.x + m[0] * d, z: s.z + m[1] * d, h, v: s.push < -0.02 ? max(0, s.speed + s.push * t) : max(s.speed, min(0.45, s.speed + max(0, s.push) * t)) }; };
    const goal = (f, t, w) => { const p = later(t), stance = (0.98 - 0.16 * quick) * 2 - w.T, half = mix(WIDE, HALF, smooth(0.05, 0.3, p.v)) + 0.05 * g.wide, on = g.ball + p.v * stance * 0.5 * w.long * (f.limp ? 0.9 : 1.04) - (p.v < 0.05 ? 0.03 * f.k : 0), o = home(f, p.x, p.z, p.h + s.spin * 0.3 * spinny, half + w.side, on); o.yaw += w.yaw;
      // Never onto or across the other foot.
      const e = f === a ? b : a, r = right(p.h + s.spin * 0.15 * spinny), gap = ((o.x - e.x) * r[0] + (o.z - e.z) * r[1]) * f.k, need = 0.13; if (gap < need) { o.x += r[0] * f.k * (need - gap); o.z += r[1] * f.k * (need - gap); } return o; };
    const off = (f) => { const o = home(f, s.x, s.z, s.heading, WIDE + 0.05 * g.wide, g.ball - 0.03 * f.k), dx = f.x - o.x, dz = f.z - o.z, m = ahead(s.heading), r = right(s.heading); return { on: dx * m[0] + dz * m[1], side: (dx * r[0] + dz * r[1]) * f.k, yaw: wrap(f.yaw - o.yaw) }; };
    if (!air) {
      let next = null; g.wait += dt;
      if (going || turning) {
        const A = off(a), B = off(b);
        next = g.last > 0 ? a : b;
        if (g.standing) next = turning && !going ? (s.spin > 0 ? a : b) : A.on < B.on - 0.04 ? a : B.on < A.on - 0.04 ? b : a; // starts with the sound leg
        if (!going) { const o = off(next); if (abs(o.yaw) < 0.12 && abs(o.on) < 0.07) { const e = next === a ? b : a, q = off(e); next = abs(q.yaw) > 0.16 || abs(q.on) > 0.1 ? e : null; } }
        // Not before the body has moved on over the other foot.
        if (next && going) { const o = off(next); if (o.on > 0.05 - s.speed * 0.1 && !g.standing) next = null; }
      } else if (g.wait > 0.12) { // come to rest: bring the feet under him if they are far out
        const bad = (f) => { const o = off(f); return max(abs(o.on) / 0.12, max(-o.side / 0.045, o.side / 0.09), abs(o.yaw) / 0.26); }, x = bad(a), y = bad(b); if (max(x, y) > 1) next = x > y ? a : b;
      }
      if (hold) next = null;
      if (next) {
        g.want = -next.k; const over = g.weight.x * -next.k;
        const shift = g.standing ? 0.55 : mix(0.3, 0.2, max(quick, spinny));
        if (g.wait > shift && over > 0.42) {
          const jitter = () => random() * 2 - 1, T = mix(mix(0.64, 0.5, quick), 0.46, spinny) * (next.limp ? 0.93 : 1.03) * (1 + 0.06 * jitter());
          next.swing = { t: 0, T, long: 1 + 0.08 * jitter(), side: 0.012 * jitter(), yaw: 0.05 * jitter(), x: next.x, z: next.z, yaw0: next.yaw, pitch: next.off.x, high: next.limp ? 0.014 + 0.012 * random() : 0.036 + 0.018 * random(), to: null };
          g.last = next.k; g.standing = false;
        }
      } else { g.still += dt; if (g.still > 0.5) g.standing = true; // now and then the other leg gets the weight
        if (g.still > g.nextRest && !hold) { g.rest = g.rest < 0 ? 0.35 : -0.5; g.nextRest = g.still + 5 + 7 * random(); } if (g.still > 0.3) g.want = hold ? hold.weight : g.rest; }
      if (next) g.still = 0; if (!going && !turning && !next) g.wait = min(g.wait, 1);
    } else {
      const w = air.swing; w.t += dt; const u = min(1, w.t / w.T), o = goal(air, w.T - w.t, w);
      if (!w.to) w.to = o; else { const k = (1 - exp6(dt * 9)) * smooth(0.95, 0.6, u); w.to.x += (o.x - w.to.x) * k; w.to.z += (o.z - w.to.z) * k; w.to.yaw += wrap(o.yaw - w.to.yaw) * k; }
      // The knee goes first, the foot hangs back, then swings through and is set down.
      const q = softer(clamp((u - 0.06) / 0.94) ** 1.08); air.x = mix(w.x, w.to.x, q); air.z = mix(w.z, w.to.z, q); air.yaw = w.yaw0 + wrap(w.to.yaw - w.yaw0) * softer(u);
      const far = hypot(w.to.x - w.x, w.to.z - w.z), size = clamp(0.45 + far * 1.1, 0.5, 1); air.y = w.high * size * 4.2 * softer(min(1, u * 1.5)) * softer(min(1, (1 - u) * 1.25)) * 0.42;
      const down = -(air.limp ? 0.04 : 0.2) * smooth(0.1, 0.4, far); air.pitch = w.pitch + (0.18 * size) * Math.sin(min(1, u / 0.5) * Math.PI) ** 2 * smooth(0, 0.1, far) + (0 - w.pitch) * softer(u / 0.7) + down * softer((u - 0.45) / 0.55); air.toes = Math.sin(u * Math.PI);
      g.want = u < 0.6 ? -air.k * 1 : mix(-air.k, air.k * 0.25, smooth(0.6, 1, u));
      if (u >= 1) { air.swing = null; air.y = 0; air.toes = 0; air.landed = 0; air.strike = air.pitch; air.off.x = 0; air.off.v = 0; g.wait = 0; g.still = 0; g.steps.push({ x: air.x, z: air.z, foot: air.k < 0 ? "left" : "right", force: clamp((air.limp ? 0.5 : 0.75) * (0.55 + 0.5 * far + 0.5 * quick)), scrape: air.limp ? clamp(0.35 + far) : 0.08 }); }
    }
    g.weight.go(g.want, going || turning ? mix(0.27, 0.2, max(quick, spinny)) : hold ? 0.5 : 0.7, dt, 0.95);
    // A planted foot rolls: heel down first, heel up as the body goes past it.
    for (const f of g.feet) if (!f.swing) {
      const o = off(f), lift = going || g.still < 0.4 ? smooth(0.05, 0.33, -o.on) * (0.35 + 0.65 * smooth(0.6, -0.6, g.weight.x * f.k)) * 0.66 : 0;
      f.off.go(lift, 0.09, dt); const strike = (f.strike ?? 0) * (1 - softer(f.landed / 0.2)); f.pitch = strike + f.off.x;
    }
  };
  return g;
}
const exp6 = (x) => Math.exp(-x);
