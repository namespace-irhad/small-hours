// How his head goes when he gets down, creeps, holds his breath and gasps. The
// rules say how far down he is and where in a step; this puts weight on it.
// Everything ends when he ends: nothing here moves him while he stands still
// except breath, heart and the small faults of balance.
import { Vector3 } from "three";
import { THIEF } from "./layout.js";

const { sin, cos, min, max, exp, PI, abs } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const EYE_LOW = 0.084, STEP = 0.055, SCRAMBLE = 0.15;

// Weight on a spring. time: about how long it takes. bounce: under 1 it goes too
// far and comes back.
const spring = () => ({ x: 0, v: 0, go(to, time, bounce, dt) {
  const w = 3 / time, n = Math.ceil(dt * w * 4) || 1, h = dt / n;
  for (let i = 0; i < n; i++) (this.v += (w * w * (to - this.x) - 2 * bounce * w * this.v) * h), (this.x += this.v * h);
  return this.x;
} });

export function createBody({ random = Math.random } = {}) {
  const s = Object.fromEntries("down side ahead dip surge pitch yaw roll jolt nod walks chest strain".split(" ").map((n) => [n, spring()]));
  const offset = new Vector3(), out = { offset, pitch: 0, yaw: 0, roll: 0, low: 0, strain: 0, pulse: { beat: false, level: 0 } };
  let was = 0, sinking = false, side = 1, beat = 0, thump = 9, sway = 0, aim = 0, aimIn = 1, clock = 0, slipping = 0, had = true;
  return {
    out,
    forget() { for (const k in s) s[k].x = s[k].v = 0; was = 0; },
    update(dt, game, yaw) {
      clock += dt;
      const p = game.player, b = game.body, low = b.low, run = p.speed > 0.27;
      // --- Down and up. The knees give first, the head follows and comes a
      // little too far. On the way up it goes forward before it rises.
      if (abs(low - was) > 1e-4) {
        const now = low > was;
        sinking = now;
        if (now && was < 0.01) side = -side;
      }
      const on = low > 0.01 && low < 0.99 ? sin(PI * low) : 0;
      was = low;
      const down = s.down.go(low, sinking ? 0.2 : 0.3, sinking ? 0.72 : 0.9, dt);
      const fore = s.ahead.go(on * (sinking ? 0.012 : 0.02) + 0.008 * low, 0.22, 0.9, dt);

      // --- Creeping: from one foot to the other, and at the end of each step
      // the weight comes down on it. It hangs on the way he has gone, not on time.
      const k = s.walks.go(low * smooth(0.02, 0.09, p.speed), 0.16, 1, dt), u = clamp(game.stride / (run ? SCRAMBLE : STEP)), wide = run ? 1.7 : 1;
      const over = -p.foot * cos(PI * u) * k * wide, dip = s.dip.go(sin(PI * u) * k * wide, 0.07, 1, dt), surge = s.surge.go(sin(2 * PI * u) * k, 0.09, 1, dt);

      // --- Balance: it slips away slowly and is put right, now and then too late.
      if ((aimIn -= dt) < 0) (aim = (random() * 2 - 1) * (0.4 + 0.6 * random())), (aimIn = 0.7 + 2.2 * random());
      sway += (aim - sway) * min(1, dt * (abs(aim - sway) > 0.8 ? 3.2 : 1.1));
      const loose = low * (1 - 0.7 * k) * (b.holding ? 0.55 : 1);

      // --- Breath lifts the shoulders. Held, they stay up and begin to shake.
      const phase = b.phase, full = phase < 0.45 ? smooth(0, 0.45, phase) : 1 - smooth(0.45, 0.88, phase);
      const chest = s.chest.go(b.holding ? 0.8 : full, b.holding ? 0.35 : 0.14, 1, dt), deep = 0.0007 + 0.0032 * b.effort;
      const strain = s.strain.go(b.holding ? smooth(0.65, 0, b.air) : b.spent ? 0.55 : 0, b.holding ? 0.3 : 0.9, 1, dt);
      for (const e of game.events) {
        if (e.type === "gasp") (s.jolt.v += 0.1 + 0.5 * e.loud), (s.nod.v += 0.7 + 3 * e.loud);
        if (e.type === "sack") s.roll.v -= 0.25;
      }

      // --- The heart, felt in the head when it is loud.
      const hard = max(p.fear * p.fear, b.holding ? 0.25 + 0.75 * (1 - b.air) : 0.7 * b.effort);
      beat += dt / (1.02 - 0.34 * p.fear - 0.24 * max(1 - b.air, b.effort));
      thump += dt;
      out.pulse.beat = beat >= 1;
      if (out.pulse.beat) (beat %= 1), (thump = 0);
      out.pulse.level = hard;
      const knock = hard * exp(-thump * 9) * sin(min(PI, thump * 22));

      // --- The cord goes over his head: that shoulder drops, and without the
      // weight he comes up.
      slipping = b.slip > 0 ? sin(PI * b.slip) : slipping * exp(-dt * 12);
      if (had && !b.hasSack) (s.jolt.v += 0.05), (s.roll.v += 0.35);
      had = b.hasSack;

      const jolt = s.jolt.go(0, 0.26, 0.55, dt), nod = s.nod.go(0, 0.3, 0.6, dt), tired = b.effort * (1 - k) * smooth(0.3, 0, p.speed);
      const shake = strain * strain, tremble = shake * (0.6 * sin(clock * 53) + 0.4 * sin(clock * 71 + 1));
      const x = s.side.go(0.0055 * over, 0.12, 0.8, dt) + 0.0026 * sway * loose + 0.005 * side * on + 0.00016 * tremble;
      const ahead = fore + 0.0045 * surge;
      const y = -(THIEF.eye - EYE_LOW) * down - 0.0042 * dip + deep * (chest - 0.5) + jolt + 0.0005 * knock - 0.004 * tired - 0.004 * slipping;
      offset.set(cos(yaw) * x - sin(yaw) * ahead, y, -sin(yaw) * x - cos(yaw) * ahead);
      out.pitch = s.pitch.go(-0.13 * on - 0.018 * dip - 0.05 * tired, 0.16, 0.8, dt) + (0.003 + 0.016 * b.effort) * (chest - 0.5) + nod * 0.5 + 0.0022 * knock + 0.0011 * tremble;
      out.yaw = s.yaw.go(0.012 * over + 0.006 * sway * loose, 0.2, 0.9, dt) + 0.0008 * shake * sin(clock * 47 + 2);
      out.roll = s.roll.go(-0.017 * over + 0.03 * side * on + 0.011 * sway * loose + 0.05 * slipping, 0.2, 0.7, dt);
      out.low = down;
      out.strain = strain;
      return out;
    },
  };
}
