// The Trace is not a stalking character. It is a split in a particular
// surface, six and a half seconds after a foot disturbed it. Keep the exact
// samples including time spent still. A rail is a break, never a shortcut
// joining two samples across a solid. Print meshes use the same timestamps.
import { RATE, STEP, clamp, flat, pt } from "./measure.js";

export const DELAY = 6.5 * RATE, WARNING = 1.65 * RATE, HEAVY = 0.295;
const LENGTH = DELAY + 1;
const stamp = (g, material) => material === "brine" || (material === "crust" && g.player.load >= HEAVY);

export function makeTrace(g) {
  const x = new Float64Array(LENGTH), z = new Float64Array(LENGTH), y = new Float64Array(LENGTH);
  const pressure = new Float32Array(LENGTH);
  let last = 0, lastStep = 0, covered = false, sounding = false;
  const trace = {
    kind: "trace", active: false, marking: false, warning: false, marks: [],
    delay: DELAY, lead: WARNING, head: pt(0, 0, 0), next: pt(0, 0, 0), radius: 0,
    broke: false, near: Infinity, washAt: -1e6,
    hear(event) {
      if (event.type === "step" || event.type === "land") lastStep = event.loud;
    },
    wash() {
      pressure.fill(0);
      trace.washAt = g.tick;
      trace.active = false;
      trace.warning = false;
      trace.marking = false;
      trace.marks.length = 0;
      sounding = false;
    },
    update() {
      const p = g.player, t = g.tick, i = t % LENGTH;
      const material = g.space.surface(p), damp = stamp(g, material);
      const ink = p.grounded && !p.climbing && damp && !g.open("sluice");
      const heavy = ink && material === "crust";
      if (heavy && !trace.broke) g.sound("crack", p, 0.29, "crust");
      trace.broke = heavy;
      pressure[i] = 0;
      if (ink) {
        x[i] = p.x; y[i] = p.y; z[i] = p.z;
        pressure[i] = clamp(0.23 + 0.65 * p.load + (g.running ? 0.31 : 0) +
          (g.gear.has("felt_wraps") ? 0 : 0.15) + 0.6 * lastStep);
        // Waiting in one place deepens that print. A stationary player still
        // sees the next crystals in time, without filling the floor with dots.
        if (!trace.marking || lastStep || t - last > 1.45 * RATE) {
          const side = (p.speed > 0.01 ? p.foot : 0) * 0.014;
          trace.marks.push({
            tick: t, x: p.x + Math.cos(p.yaw) * side, y: p.y, z: p.z - Math.sin(p.yaw) * side,
            yaw: p.yaw, side: p.foot, heavy, strength: pressure[i],
          });
          last = t;
        }
      }
      trace.marking = ink;
      lastStep = 0;
      while (trace.marks.length && t - trace.marks[0].tick > DELAY + RATE) trace.marks.shift();

      const at = (i + 1) % LENGTH, early = (at + WARNING) % LENGTH;
      trace.active = pressure[at] > 0;
      trace.warning = pressure[early] > 0;
      trace.head.x = x[at]; trace.head.y = y[at]; trace.head.z = z[at];
      trace.next.x = x[early]; trace.next.y = y[early]; trace.next.z = z[early];
      trace.radius = 0.095 + 0.083 * pressure[at];
      const near = trace.active ? flat(p, trace.head) : Infinity;
      const warn = trace.warning ? flat(p, trace.next) : Infinity;
      trace.near = Math.min(near, warn);
      if (trace.warning && !covered) g.sound("crystal", trace.next, 0.27, "brine");
      if (trace.active && !sounding) g.sound("split", trace.head, 0.47, "brine");
      covered = trace.warning;
      sounding = trace.active;
      const fright = clamp(1 - trace.near / 0.82) * (ink ? 1 : 0.37);
      p.fear += (fright - p.fear) * (1 - Math.exp(-STEP * (fright > p.fear ? 12 : 1.5)));
      if (ink && near < trace.radius && Math.abs(p.y - trace.head.y) < 0.09 &&
          g.space.clear(pt(p.x, p.y + 0.054, p.z), pt(trace.head.x, trace.head.y + 0.054, trace.head.z), 0.008)) {
        g.strike();
      }
    },
  };
  return trace;
}
