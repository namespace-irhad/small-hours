// A small graph, recomputed only when a shutter moves. Geometric proximity
// alone does not make a path. Cutting a connection strands the darkness on
// the far side, even when that side still looks dark.
import { clamp, mix } from "./measure.js";
import { bearings, shades } from "./places/foundry.js";

// The shutter and the lamp overlap on the near feed. Only the lamp
// reaches the second one, which is bare floor until the spoon goes out.
// Read both clocks so the ash can warn of a live path *before* the last
// light dies, even if the two thieves are operating different controls.
export function shadedAt(g, name) {
  const wick = g.until("wick");
  if (name === "wick") return g.changed ? wick : Infinity;
  const first = Math.max(g.until("iris"), wick);
  return name === "iris" || !g.changed ? first : wick;
}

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

// One capsule covers a convex interval of the ray. Find that interval by
// intersecting its rectangular middle and two round ends. This is only
// needed to check an actual blow. A narrow slit of light still counts,
// even if a long way round connects the two shadows somewhere else.
function clipShade(e, a, dx, dz, square) {
  const x = a.x - e.x, z = a.z - e.z, w = e.width;
  const ux = e.dx / e.length, uz = e.dz / e.length;
  let lo = 0, hi = 1;
  function slab(at, speed, left, right) {
    if (Math.abs(speed) < 1e-12) return at >= left && at <= right;
    const u = (left - at) / speed, v = (right - at) / speed;
    lo = Math.max(lo, Math.min(u,v));
    hi = Math.min(hi, Math.max(u,v));
    return lo <= hi;
  }
  if (!slab(x*ux + z*uz, dx*ux + dz*uz, 0, e.length) ||
      !slab(x*uz - z*ux, dx*uz - dz*ux, -w, w)) {
    lo = Infinity; hi = -Infinity;
  }
  function disc(x, z) {
    const t = -(x * dx + z * dz) / square;
    const cross = x * dz - z * dx, spare = w * w * square - cross * cross;
    if (spare < 0) return;
    const r = Math.sqrt(spare) / square;
    if (t + r < 0 || t - r > 1) return;
    lo = Math.min(lo, t - r);
    hi = Math.max(hi, t + r);
  }
  disc(x,z);
  disc(x - e.dx,z - e.dz);
  return lo <= hi ? { lo, hi } : null;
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
  function reach(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, square = dx*dx + dz*dz;
    if (square < 1e-18) return closest(a) ? 1 : 0;
    const intervals = [];
    for (const e of list) if (e.live) {
      const hit = clipShade(e, a, dx, dz, square);
      if (!hit) continue;
      if (hit.lo <= 0 && hit.hi >= 1) return 1;
      intervals.push(hit);
    }
    intervals.sort((a,b) => a.lo - b.lo);
    let end = 0;
    for (const hit of intervals) {
      if (hit.lo > end + 1e-9) break;
      end = Math.max(end, hit.hi);
    }
    return Math.min(end, 1);
  }
  const spans = (a, b) => reach(a,b) >= 1 - 1e-9;

  // Carry a disturbance down a live shadow. Where two routes around a
  // loop meet, each side hears the earlier one. Visit a length just once,
  // in order of arrival, giving the distance to its nearer end in metres.
  const arrival = new Float64Array(names.length);
  function transmit(at, visit) {
    if (!at?.e.live) return;
    const { e: source, s } = at;
    for (let i = 0; i < arrival.length; i++) {
      arrival[i] = Math.min(s + paths.dist[source.a][i], source.length - s + paths.dist[source.b][i]);
    }
    for (const e of list) if (e.live) {
      const a = arrival[e.a], b = arrival[e.b], here = e === source;
      const cut = here ? s : clamp(.5 * (b - a + e.length), 0, e.length);
      if (cut > 1e-7) visit(e, here ? s : 0, here ? 0 : cut, here ? 0 : a);
      if (cut < e.length - 1e-7) visit(e, here ? s : e.length, here ? e.length : cut, here ? 0 : b);
    }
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
  return { list, change, closest, reach, spans, advance, transmit, origin: () => onEdge(list[0], 0) };
}
