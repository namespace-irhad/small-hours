// The Trace is not a stalking character. It is a split in a particular
// surface, six and a half seconds after a foot disturbed it. Keep the exact
// samples including time spent still. A rail is a break, never a shortcut
// joining two samples across a solid. Print meshes use the same timestamps.
import { RATE, STEP, THIEF, clamp, flat, pt } from "./measure.js";
import { waterline } from "./places/sea.js";

export const DELAY = 6.5 * RATE, WARNING = 1.65 * RATE, HEAVY = 0.295;
const LENGTH = DELAY + 1;
const stamp = (g, material) => material === "brine" || (material === "crust" && g.player.load >= HEAVY);

export function makeTrace(g) {
  const valve = g.level.controls.find((c) => c.action === "wash");
  for (const b of g.level.pools) {
    const [u, v, offset] = b.flow;
    b.materialAt = (x, z) => u * x + v * z + offset <= waterline(g) ? "rail" : "brine";
  }
  const x = new Float64Array(LENGTH), z = new Float64Array(LENGTH), y = new Float64Array(LENGTH);
  const channel = g.level.pools[0].max[1];
  const exposed = (x, y, z) => y === channel && g.space.surface({ x, y, z }) === "rail";
  const pressure = new Float32Array(LENGTH), steps = new Float32Array(LENGTH);
  let last = 0, lastStep = 0, pulse = 0, covered = false, sounding = false, iron = false, close = false;
  let loaded;
  function sever() {
    pressure.fill(0);
    steps.fill(0);
    trace.active = trace.warning = trace.marking = false;
    trace.marks.length = 0;
    trace.near = Infinity;
    covered = sounding = close = false;
    pulse = 0;
  }
  const trace = {
    kind: "trace", active: false, marking: false, warning: false, marks: [],
    delay: DELAY, lead: WARNING, head: pt(0, 0, 0), next: pt(0, 0, 0), radius: 0,
    broke: false, near: Infinity, washAt: -1e6,
    hear(event) {
      if (event.type === "step" || event.type === "land") lastStep = event.loud;
    },
    wash(at = g.tick) {
      sever();
      trace.washAt = at;
    },
    update() {
      const p = g.player, t = g.tick, i = t % LENGTH;
      // The spring clicks before the route changes under his feet. He
      // can hear it on safe stone or while unpacking on the pier.
      const full = p.load >= HEAVY;
      if (loaded != null && full !== loaded && g.body.hasSack)
        g.sound(full ? "strain" : "lighten",p,.077,"cloth");
      loaded = full;
      if (g.until("sluice") - t === RATE) g.sound("drain", valve, .16, "rail");
      const material = g.space.surface(p), damp = stamp(g, material);
      // A dry support buys time. Iron cuts the old path away altogether.
      // He has to put his weight on it. A rail beside him is no shelter.
      const safe = p.grounded && !p.climbing && material === "rail";
      if (safe && !iron && trace.marks.length) {
        g.sound("sever", p, .22, material);
        sever();
      }
      iron = safe;
      const ink = p.grounded && !p.climbing && damp && !g.open("sluice");
      const heavy = ink && material === "crust", fractured = heavy && !trace.broke;
      if (fractured) g.sound("crack", p, 0.29, "crust");
      trace.broke = heavy;
      pressure[i] = steps[i] = 0;
      pulse = Math.max(lastStep, pulse * Math.exp(-STEP / .23));
      if (ink) {
        x[i] = p.x; y[i] = p.y; z[i] = p.z;
        steps[i] = lastStep;
        pressure[i] = clamp(0.23 + 0.65 * p.load + (g.running ? 0.31 : 0) +
          (g.gear.has("felt_wraps") ? 0 : 0.15) + 0.6 * pulse);
        // Waiting in one place deepens that print. A stationary player still
        // sees the next crystals in time, without filling the floor with dots.
        if (!trace.marking || lastStep || fractured || t - last > 1.45 * RATE) {
          const side = (p.speed > 0.01 ? p.foot : 0) * 0.014;
          // The mark is at the sole, even on the last sliver of a ledge.
          // Keep the delayed split itself on the exact body samples above.
          const top = p.y > .003 && g.space.support(p.x,p.y + .003,p.z,THIEF.radius);
          const foot = (u, axis) => top ? clamp(u,top.min[axis] + .003,top.max[axis] - .003) : u;
          trace.marks.push({
            tick: t, x: foot(p.x + Math.cos(p.yaw) * side,0), y: p.y, z: foot(p.z - Math.sin(p.yaw) * side,2),
            yaw: p.yaw, side: p.foot, heavy, strength: pressure[i],
          });
          last = t;
        }
      }
      trace.marking = ink;
      lastStep = 0;
      while (trace.marks.length && t - trace.marks[0].tick > DELAY + RATE) trace.marks.shift();
      // A partner may have already left prints across the covered rail.
      // They wash out progressively, along with their delayed contacts.
      if (g.changed && waterline(g) < 2.13) {
        for (let j = trace.marks.length - 1; j >= 0; j--) {
          const m = trace.marks[j];
          if (exposed(m.x, m.y, m.z)) trace.marks.splice(j, 1);
        }
      }

      const at = (i + 1) % LENGTH, early = (at + WARNING) % LENGTH;
      trace.active = pressure[at] > 0 && !exposed(x[at], y[at], z[at]);
      trace.warning = pressure[early] > 0 && !exposed(x[early], y[early], z[early]);
      trace.head.x = x[at]; trace.head.y = y[at]; trace.head.z = z[at];
      trace.next.x = x[early]; trace.next.y = y[early]; trace.next.z = z[early];
      trace.radius = 0.095 + 0.083 * pressure[at];
      const near = trace.active ? flat(p, trace.head) : Infinity;
      const warn = trace.warning ? flat(p, trace.next) : Infinity;
      const low = Math.abs(p.y - trace.head.y) < .09;
      const danger = low ? near : Infinity, approach = Math.abs(p.y - trace.next.y) < .09 ? warn : Infinity;
      trace.near = Math.min(danger, approach);
      if (trace.warning && !covered) g.sound("crystal", trace.next, 0.27, "brine");
      if (trace.active && !sounding) g.sound("split", trace.head, 0.47, "brine");
      // Its second tread lands where the real sound came from, even if
      // the player is facing the other way or has stopped walking.
      if (trace.active && steps[at]) g.sound("retread", trace.head, .083 + .57 * steps[at], "brine");
      const urgent = ink && trace.near < .355;
      if (urgent && !close) g.sound("shear", danger < approach ? trace.head : trace.next, .29, "brine");
      close = urgent;
      covered = trace.warning;
      sounding = trace.active;
      const fright = clamp(1 - trace.near / 0.82) * (ink ? 1 : 0.37);
      p.fear += (fright - p.fear) * (1 - Math.exp(-STEP * (fright > p.fear ? 12 : 1.5)));
      if (ink && near < trace.radius && low &&
          g.space.clear(pt(p.x, p.y + 0.054, p.z), pt(trace.head.x, trace.head.y + 0.054, trace.head.z), 0.008)) {
        g.strike();
      }
    },
  };
  return trace;
}
