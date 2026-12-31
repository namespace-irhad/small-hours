// A doubled tape paid out by one spool. Follow both edges from the stay
// through the runners to the crossbar. Sound travels with the runners.
// Heights are measured from the supports, including the step in the forge.
import { clamp, distance, mix, pt } from "./measure.js";

export function braid(level) {
  const start = level.controls.find((c) => c.action === "tie");
  const strips = level.boxes.filter((b) => b.kind === "line").sort((a, b) => a.min[2] - b.min[2]);
  const post = level.boxes.find((b) => b.kind === "anchor");
  function course(side) {
    const stops = [];
    let length = 0;
    function add(x, y, z) {
      const spot = pt(x, y, z);
      const last = stops.at(-1);
      length += last ? distance(spot, last) : 0;
      stops.push({ ...spot, s: length });
    }
    add(start.x + side * .015, start.base + .0042, start.z);
    let x, y;
    for (const strip of strips) {
      const { min, max } = strip;
      const u = mix(min[0], max[0], .5 + side * .434);
      const v = max[1] + .0028;
      if (y != null && v > y) {
        add(x, v, min[2] - .006);
        add(u, v, min[2] + .018);
      } else add(u, v, min[2]);
      x = u; y = v;
      add(x, y, strip === level.shortcut ? post.z : max[2] - .006);
    }
    const speed = 4.27;
    function point(f, out = {}) {
      const s = clamp(f) * length;
      let i = 0;
      while (i + 2 < stops.length && s > stops[i + 1].s) i++;
      const a = stops[i], b = stops[i + 1], t = (s - a.s) / (b.s - a.s);
      out.x = mix(a.x, b.x, t);
      out.y = mix(a.y, b.y, t);
      out.z = mix(a.z, b.z, t);
      return out;
    }
    return { side, stops, point, duration: length / speed, length };
  }
  const edges = [-1, 1].map(course);
  const duration = Math.max(edges[0].duration, edges[1].duration);
  return { start, post, strips, edges, duration };
}
