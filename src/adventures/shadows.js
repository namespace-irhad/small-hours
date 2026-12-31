// A small graph, recomputed only when a shutter moves. Geometric proximity
// alone does not make a path. Cutting a connection strands the darkness on
// the far side, even when that side still looks dark.
import { clamp, mix } from "./measure.js";
import { bearings, shades } from "./places/foundry.js";

function connect(list) {
  const n = Object.keys(bearings).length;
  const dist = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 0 : Infinity));
  const first = Array.from({ length: n }, () => new Array(n));
  for (const e of list) if (e.on) {
    dist[e.a][e.b] = dist[e.b][e.a] = e.length;
    first[e.a][e.b] = first[e.b][e.a] = e;
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const through = dist[i][k] + dist[k][j];
    if (through + 1e-8 < dist[i][j]) {
      dist[i][j] = through;
      first[i][j] = first[i][k];
    }
  }
  for (const e of list) e.live = e.on && Number.isFinite(dist[0][e.a]);
  return { dist, first };
}

function foot(e, x, z) {
  return clamp(((x - e.x) * e.dx + (z - e.z) * e.dz) / e.length, 0, e.length);
}
export function onEdge(e, s, out = {}) {
  out.e = e;
  out.s = s;
  out.x = mix(e.x, e.x + e.dx, s / e.length);
  out.z = mix(e.z, e.z + e.dz, s / e.length);
  out.y = 0;
  return out;
}

export function shadowWays() {
  const names = Object.keys(bearings);
  const list = shades.map(([from, to, width, after, control], id) => {
    const [x, z] = bearings[from], dx = bearings[to][0] - x, dz = bearings[to][1] - z;
    return { id, a: names.indexOf(from), b: names.indexOf(to), x, z, dx, dz, length: Math.hypot(dx, dz), width, after, control };
  });
  let paths, pattern = -1;
  function change(stolen, iris, wick) {
    const state = +stolen + 2 * iris + 4 * wick;
    if (pattern === state) return false;
    pattern = state;
    for (const e of list) {
      const available = !e.after || stolen;
      e.cut = available && (e.control === "iris" ? iris || wick : e.control === "wick" && wick);
      e.on = available && !e.cut;
    }
    paths = connect(list);
    return true;
  }
  change(false, false, false);
  function closest(p, liveOnly = true, out) {
    if (p.y > 0.028 || p.y < -0.005) return null;
    let least = Infinity, at, which;
    for (const e of list) {
      if (liveOnly ? !e.live : !e.on) continue;
      const s = foot(e, p.x, p.z), t = s / e.length;
      const d = (e.x + t * e.dx - p.x) ** 2 + (e.z + t * e.dz - p.z) ** 2;
      if (d <= e.width ** 2 && d < least) { least = d; at = s; which = e; }
    }
    return which ? onEdge(which, at, out) : null;
  }

  // Return the actual remaining path length. Mutate only the travelling dent
  // when distance is provided. A turn goes via the common vertex, never through
  // a bright patch between branches.
  function advance(here, there, distance = 0) {
    const a = here.e, b = there.e;
    if (!a.live || !b.live) return Infinity;
    if (a === b) {
      const left = there.s - here.s;
      if (distance) onEdge(a, here.s + clamp(left, -distance, distance), here);
      return Math.max(0, Math.abs(left) - distance);
    }
    let best = Infinity, via, goal, from;
    for (const start of [a.a, a.b]) {
      const away = start === a.a ? here.s : a.length - here.s;
      for (const end of [b.a, b.b]) {
        const d = away + paths.dist[start][end] + (end === b.a ? there.s : b.length - there.s);
        if (d < best) { best = d; via = start; goal = end; from = away; }
      }
    }
    if (distance && Number.isFinite(best)) {
      if (from > distance) onEdge(a, here.s + (via === a.a ? -distance : distance), here);
      else {
        const next = via === goal ? b : paths.first[via][goal];
        const left = Math.min(distance - from, best - from, next.length);
        onEdge(next, via === next.a ? left : next.length - left, here);
      }
    }
    return Math.max(0, best - distance);
  }
  return { list, change, closest, advance, origin: () => onEdge(list[0], 0) };
}
