// Which rooms an eye, or a lamp, can see through the doorways. The free spaces of
// layout.js are the cells. Where two of them touch is a doorway.
const E = 1e-4;
// Whose model fills a cell. A doorway belongs to the rooms on both sides.
const ROOMS = {
  kitchen: ["kitchen"], fireplace: ["kitchen"], hall: ["hall"], pantry: ["pantry"], bedroom: ["bedroom"],
  "kitchen-door": ["kitchen", "hall"], "pantry-door": ["pantry", "hall"], "bedroom-door": ["bedroom", "hall"],
  hole: ["walls", "kitchen"], "hall-crack": ["walls", "hall"], "middle-hole": ["walls", "hall"], "bedroom-hole": ["walls", "bedroom"], "pantry-hole": ["walls", "pantry"],
};

export function cells(areas) {
  const all = areas.map((a) => ({ name: a.name, low: [a.x[0], a.low ?? 0, a.z[0]], high: [a.x[1], a.height, a.z[1]], rooms: a.rooms ?? ROOMS[a.name] ?? ["walls"], doors: [] }));
  for (const a of all) for (const b of all) {
    if (a === b) continue;
    const from = a.low.map((v, i) => Math.max(v, b.low[i])), to = a.high.map((v, i) => Math.min(v, b.high[i])), wide = to.map((v, i) => v - from[i]);
    if (wide.some((w) => w < -E) || wide.filter((w) => w < E).length > 1) continue;
    const flat = wide.findIndex((w) => w < E);
    if (flat < 0) { a.doors.push({ to: b, corners: null }); continue; } // they overlap: one space
    const [u, v] = [0, 1, 2].filter((i) => i !== flat), corner = (s, t) => { const p = []; p[flat] = from[flat]; p[u] = s ? to[u] : from[u]; p[v] = t ? to[v] : from[v]; return p; };
    a.doors.push({ to: b, flat, at: from[flat], u, v, from, till: to, corners: [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)] });
  }
  return all;
}

const inside = (c, p, r = 0) => p.every((v, i) => v >= c.low[i] - r && v <= c.high[i] + r);
const off = (c, p) => Math.hypot(...p.map((v, i) => Math.max(c.low[i] - v, 0, v - c.high[i])));
export function where(all, p, r = 0) {
  const found = all.filter((c) => inside(c, p, r));
  // A lamp hangs on the wall and a head leans over an edge: then the nearest.
  return found.length ? found : [all.reduce((a, b) => (off(b, p) < off(a, p) ? b : a))];
}

const side = (n, eye, p) => n[0] * (p[0] - eye[0]) + n[1] * (p[1] - eye[1]) + n[2] * (p[2] - eye[2]);
function cut(shape, planes, eye) {
  for (const n of planes) {
    const out = [];
    for (let i = 0; i < shape.length; i++) {
      const a = shape[i], b = shape[(i + 1) % shape.length], s = side(n, eye, a), t = side(n, eye, b);
      if (s >= 0) out.push(a);
      if (s >= 0 !== t >= 0) { const k = s / (s - t); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); }
    }
    if (out.length < 3) return null;
    shape = out;
  }
  return shape;
}
// The planes through the eye and the edges of a hole.
function around(shape, eye) {
  const mid = [0, 1, 2].map((i) => shape.reduce((s, p) => s + p[i], 0) / shape.length), planes = [];
  for (let i = 0; i < shape.length; i++) {
    const a = shape[i].map((v, k) => v - eye[k]), b = shape[(i + 1) % shape.length].map((v, k) => v - eye[k]);
    let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) continue;
    n = n.map((v) => v / l);
    planes.push(side(n, eye, mid) < 0 ? n.map((v) => -v) : n);
  }
  return planes;
}

// The four sides of what a camera sees, pointing inward. m: projection times view, by columns.
export function sides(m) {
  const row = (i) => [m[i], m[4 + i], m[8 + i]], w = row(3), plane = (r, s) => { const n = w.map((v, i) => v + s * r[i]), l = Math.hypot(...n); return n.map((v) => v / l); };
  return [plane(row(0), 1), plane(row(0), -1), plane(row(1), 1), plane(row(1), -1)];
}

// Is any of a box (low x y z, high x y z) inside one of these ways of looking?
export function touches(ways, b, i = 0) {
  for (const planes of ways) {
    let all = true;
    for (const n of planes) {
      const e = planes.eye;
      if (n[0] * ((n[0] > 0 ? b[i + 3] : b[i]) - e[0]) + n[1] * ((n[1] > 0 ? b[i + 4] : b[i + 1]) - e[1]) + n[2] * ((n[2] > 0 ? b[i + 5] : b[i + 2]) - e[2]) < -0.05) { all = false; break; }
    }
    if (all) return true;
  }
  return false;
}

// room name -> how many doorways away. ways: through which holes, for `touches`. No planes: looks everywhere. far: a lamp that ends.
export function look(all, eye, planes, far = Infinity) {
  const seen = new Map(), way = new Set(), ways = (seen.ways = new Map());
  const go = (cell, planes, deep) => {
    planes.eye = eye;
    for (const r of cell.rooms) {
      if (!(seen.get(r) <= deep)) seen.set(r, deep);
      const l = ways.get(r);
      if (!l) ways.set(r, [planes]); else if (!l.includes(planes)) l.push(planes);
    }
    if (deep > 9) return;
    way.add(cell);
    for (const door of cell.doors) {
      if (way.has(door.to)) continue;
      if (!door.corners) { go(door.to, planes, deep); continue; }
      const near = Math.abs(eye[door.flat] - door.at);
      if (near > far) continue;
      // In the doorway itself the hole has no edges to look past.
      if (near < 0.03 && [door.u, door.v].every((i) => eye[i] > door.from[i] - 0.03 && eye[i] < door.till[i] + 0.03)) { go(door.to, planes, deep + 1); continue; }
      const left = cut(door.corners, planes, eye);
      if (left) go(door.to, around(left, eye), deep + 1);
    }
    way.delete(cell);
  };
  for (const cell of where(all, eye)) go(cell, planes, 0);
  return seen;
}
