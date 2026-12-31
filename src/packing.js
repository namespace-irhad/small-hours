// How food goes into the sack. Nothing gets smaller and nothing comes up to his eyes: small things
// roll out of his low hand into the sack beside them, all others stay where they lie and the sack is pulled
// over them; a wedge he then raises in it and shakes down. The cloth goes round the
// thing as it is (src/hands/bag.js); it is not drawn any more once the mouth is shut.
// WAYS, foodAt: the same thing held to a full sack and put back, and taken out again.
import { Quaternion, Vector3 } from "three";
import { LOOT } from "./rules.js";
const { min, max, abs, sin, PI } = Math, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); }, mix = (a, b, t) => a + (b - a) * t;
const DOWN = V(0, -1, 0), g = LOOT.grip;
// way: how it goes in, seen from him. mouth: where he holds the sack for that. from, until: it opens.
export const WAYS = {
  small: { way: V(-0.12, -0.94, -0.3).normalize(), mouth: V(-0.02, 0, -0.06), low: 0, wide: 0.1, deep: 0, from: 0.49, front: 0.37, lets: 0.07 },
  middle: { way: V(-0.3, -0.84, -0.45).normalize(), mouth: V(-0.022, 0, -0.068), low: 0.004, wide: 0.55, deep: 0.35, from: 0.475, front: 0.36, lets: 0.15 },
  large: { way: V(-0.86, -0.47, -0.2).normalize(), mouth: V(-0.052, 0, -0.092), low: 0.012, wide: 1, deep: 1.25, from: 0.44, front: 0.33, lets: 0.11 },
};
export const kindOf = (size) => { const long = max(...size); return long > 0.15 ? "large" : long > 0.085 && min(...size) > 0.03 ? "middle" : "small"; };
// Its longest side along the way in, by the shortest turn. lies: how it lies now.
// share: how long a side must be against the longest to count.
export function endFirst(shape, lies, way, share = 0.9) {
  const s = shape.size.toArray(), most = max(...s), v = V(); let best = null;
  for (let k = 0; k < 3; k++) if (s[k] > most * share) for (const n of [-1, 1]) { v.set(0, 0, 0).setComponent(k, n).applyQuaternion(lies); const d = v.dot(way); if (!best || d > best.d) best = { d, v: v.clone() }; }
  return new Quaternion().setFromUnitVectors(best.v, way).multiply(lies);
}
// How far it reaches along this way from its middle.
export function reach(shape, q, way) {
  const v = way.clone().applyQuaternion(q.clone().invert()), s = shape.size;
  return 0.5 * Math.hypot(v.x * s.x, v.y * s.y, v.z * s.z);
}
export function pack(P, lies) {
  const kind = kindOf(P.size), W = WAYS[kind], end = kind === "small" ? lies.clone() : endFirst(P.shape, lies, W.way);
  Object.assign(P, { kind, W, lies, end, half: reach(P.shape, end, W.way), in: stowed(P, kind, lies) });
}
// How far in: what falls gets faster; what is pushed goes in two shoves with a stop between them.
export const sunk = (P, u) => P.kind === "small" ? clamp((u - 0.7) / 0.055) ** 2 : P.kind === "middle" ? 0.62 * ease(0.665, 0.745, u) + 0.38 * ease(0.77, 0.85, u) : 0.55 * ease(0.62, 0.725, u) + 0.45 * ease(0.755, 0.86, u);
export const opened = (P, u) => ease(P.W.from, P.W.from + 0.11, u) * (1 - (P.kind === "small" ? ease(0.925, 1, u) : ease(0.89, 0.985, u)));
export const drawn = (P, u) => ease(P.W.front, P.W.front + 0.17, u);
// The sack comes up beside the thing, not through it: the cloth gives way from the start.
export const tight = (P, u) => ease(P.W.front - 0.06, P.W.front, u) * (1 - (P.kind === "small" ? ease(0.86, 0.9, u) : ease(0.965, 1, u)));
// From below, once it is off the ground.
export const under = (u) => ease(g + 0.03, g + 0.12, u);
// Where it is at the share u of the movement. M: middle of the mouth, table: how it lay, all as he sees it.
const swing = V(), side = V(1, 0, 0), roll = new Quaternion();
export function foodAt(P, u, M, table, feet) {
  const c0 = P.shape.mid, w = P.w, half = P.tall / 2, small = P.kind === "small", large = P.kind === "large", start = large ? 0.62 : LOOT.over;
  // A pull that finds it heavier than it looked, then it comes, sinks back and is caught.
  const tug = ease(g - 0.02, g + 0.025, u) * (1 - ease(g + 0.03, g + 0.07, u)), up = ease(g + 0.015, g + 0.12, u), near = P.out ? 0 : ease(g + 0.04, g + 0.17, u), go = ease(g + 0.1, start, u), inn = sunk(P, u);
  const sink = ease(g + 0.1, g + 0.15, u) * (1 - ease(g + 0.16, g + 0.23, u)), late = ease(g + (small ? 0.11 : 0.045), start + (small ? 0.015 : 0.045), u); // turned over a long way, never at once
  const q = table.q.clone().premultiply(roll.setFromAxisAngle(side, 0.1 * tug + (0.12 + 0.12 * w) * up * (1 - go))).slerp(P.end, late);
  if (small) q.premultiply(roll.setFromAxisAngle(V(0, 0, 1), 0.5 * ease(0.6, 0.7, u) + 0.9 * inn)); // out of the palm it rolls
  // The hands are never quite still, less with the thing on the rim.
  const free = up * (1 - inn), unrest = (0.0009 + 0.0022 * w) * free;
  q.premultiply(roll.setFromAxisAngle(V(0, 0, 1), (0.02 + 0.05 * w) * sin(26 * (u - g)) * free));
  const m = table.p.clone().add(c0.clone().applyQuaternion(table.q)), chest = V(0.004, max(feet + half + 0.012, -0.072 - 0.12 * half), -0.052 - min(P.hd, 0.055) * 0.85);
  // He comes to the mouth a little beside it, sees that, and puts it right.
  const over = M.clone().addScaledVector(P.W.way, -(P.half + (small ? 0.012 : 0.003))), miss = ease(start - 0.1, start - 0.02, u) * (1 - ease(start - 0.015, start + 0.05, u)), inside = M.clone().addScaledVector(P.W.way, P.half + (small ? 0.045 : 0.016));
  if (P.out) over.add(swing.set(0, -0.012, -0.055)); // out of the sack it goes away from him, not up to his eyes
  m.y += 0.004 * tug + 0.02 * up * (1 - near); m.z += 0.002 * tug;
  m.lerp(chest, near); m.y -= (0.004 + 0.012 * w) * sink; m.lerp(over, go);
  m.add(swing.set(0.006, 0.003, -0.003).multiplyScalar(miss)); m.lerp(inside, inn);
  m.x += unrest * sin(u * 71 + 1); m.y += unrest * sin(u * 57);
  // Pressed once more it gives way, and comes back a little.
  m.addScaledVector(P.W.way, 0.006 * ease(0.865, 0.895, u) - 0.003 * ease(0.895, 0.94, u));
  // While the mouth is drawn shut it slides on down to the others.
  if (!large) m.addScaledVector(P.W.way, (small ? 0.065 : 0.02) * ease(small ? 0.855 : 0.87, small ? 0.95 : 0.925, u));
  const p = m.sub(c0.clone().applyQuaternion(q)), room = 0.024 * ease(g, g + 0.12, u) * (1 - inn), back = q.clone().invert();
  // Never in his face: what comes too near his eyes is held further off.
  for (let i = 0; i < 4 && room > 0.001; i++) { const d = P.shape.away(p.clone().negate().applyQuaternion(back)); if (d >= room) break; p.addScaledVector(swing.set(-0.1, -0.5, -0.86), room - d); }
  // Only down in the dark, under his hand, it gets a little smaller, so that the mouth can close over it.
  return { p, q, s: small ? 1 - 0.45 * ease(0.87, 0.96, u) : 1 };
}
// What lies on top in the open sack: deep down in an empty one, over the rim of a full one.
// under: how much lower, for the big piece that carries the one on top.
export function onTop(shape, M, filled, dug, under = 0) {
  const way = WAYS.small.way, q = endFirst(shape, new Quaternion(), way), half = reach(shape, q, way), depth = mix(0.034, 0.002, clamp(filled)) + 0.05 * dug + under;
  return { p: M.clone().addScaledVector(way, half + depth).sub(shape.mid.clone().applyQuaternion(q)), q, s: 1 };
}

// ---- putting it in. All as he sees it, the ground he stands on at feet.
// way: into the sack. at: middle of the mouth, y above the ground. From him to the left end of a loaf it is one movement.
const INTO = {
  small: { way: V(-0.87, -0.43, -0.2).normalize(), at: V(-0.034, 0.042, -0.092), deep: 0.1, wide: 0.15 },
  middle: { way: V(-0.96, 0, 0.26).normalize(), wide: 0.45, pulls: [[0.37, 0.47, 0.5], [0.5, 0.615, 0.5]] },
  large: { way: V(-0.97, 0, 0.24).normalize(), wide: 1, pulls: [[0.41, 0.51, 0.3], [0.54, 0.65, 0.36], [0.68, 0.8, 0.34]] },
};
const LEANS = V(-0.66, -0.74, -0.1).normalize(), HANGS = V(-0.1, -0.99, -0.06).normalize(), up3 = V(0, 1, 0);
function stowed(P, kind, lies) {
  if (kind === "small" && min(...P.size) > 0.045) kind = "middle"; // an apple is as wide as his chest: it stays down
  const I = INTO[kind], slim = kind === "small" && max(...P.size) > 0.07; let end = kind === "small" && !slim ? lies.clone() : endFirst(P.shape, lies, I.way, kind === "middle" ? 0.5 : 0.9);
  return { kind, slim, pulls: I.pulls, way: I.way.clone(), end, half: reach(P.shape, end, I.way), tall: reach(P.shape, end, up3) };
}
const bump = (a, b, u) => { const t = clamp((u - a) / (b - a)); return sin(PI * t) ** 2; };
// Pulls at the cloth for what lies there; what is small falls.
const inside = (N, u) => N.pulls ? N.pulls.reduce((x, [a, b, by]) => x + by * ease(a, b, u), 0) : clamp((u - 0.69) / 0.085) ** 1.7;
const effort = (N, u) => N.pulls.reduce((x, [a, b]) => x + bump(a, b + 0.012, u), 0);
const travel = (N, u) => mix(-(N.half + 0.01), N.half + 0.018, inside(N, u));
// A wedge in the sack is lifted by the mouth, not high, and shaken down. 0..1
const raised = (N, u) => (N.kind === "middle" ? ease(0.635, 0.76, u) : 0), shaken = (u) => { const x = clamp((u - 0.765) / 0.11); return sin(2 * PI * x) ** 2 * (1 - 0.35 * x); };
const SLANT = V(-0.42, -0.9, -0.05).normalize();
// Where it lies meanwhile: pushed a little into the sack with every pull, rocking.
function lyingAt(P, u, table, feet, out) {
  const N = P.in, inn = inside(N, u), set = ease(0.24, 0.38, u);
  out.copy(P.shape.mid).applyQuaternion(table.q).add(table.p);
  out.y = mix(out.y, feet + N.tall + 0.001, set);
  out.x -= 0.045 * inn; out.z += 0.012 * inn - 0.008 * set; out.y += 0.0025 * effort(N, u);
  return out;
}
const c1 = V();
// The sack: where its mouth is wanted, which way it lies, how far it is open and pulled out.
export function sackFor(P, u, table, feet) {
  const N = P.in, I = INTO[N.kind], shut = 1 - ease(0.885, 0.955, u), RAISE = 0.24;
  if (N.pulls) {
    const d = travel(N, u), M = lyingAt(P, u, table, feet, V()).addScaledVector(N.way, -d), up = raised(N, u), begin = N.pulls[0][0]; M.y = max(M.y, feet + 0.046) + 0.004 * effort(N, u) + 0.006 * ease(0.88, 0.95, u);
    if (up) M.lerp(c1.set(M.x + 0.004, feet + 0.074, M.z + 0.006), up), (M.y += 0.011 * shaken(u));
    // Gathered up before it is on, pulled out as it goes over. long: from the mouth to its bottom.
    return { M, way: up ? N.way.clone().lerp(SLANT, RAISE * up).normalize() : N.way, front: ease(begin - 0.24, begin - 0.04, u), open: ease(begin - 0.18, begin - 0.05, u) * shut * (1 - 0.5 * up), wide: I.wide, long: max(0.055, d + N.half + 0.02) };
  }
  // In it: upright, shaken down, and then the cord.
  const stand = ease(0.737, 0.876, u), x = clamp((u - 0.805) / 0.095);
  const low = ease(-0.121, -0.079, feet);
  const M = mouth(I, feet).lerp(c1.set(-0.026, feet + mix(0.088, 0.042, low)
    + (N.slim ? 0.012 : 0), mix(-0.051, -0.035, low)), stand);
  M.y += 0.009 * sin(2 * PI * x) ** 2 * (1 - 0.35 * x);
  return { M, way: N.way.clone().lerp(N.slim ? LEANS : HANGS, stand).normalize(), front: ease(0.5, 0.645, u), open: ease(0.55, 0.65, u) * shut, wide: I.wide, deep: N.slim ? 0.4 : I.deep };
}
// Carry the mouth between the wrists. A crouched thief has much less
// vertical clearance when he gathers it back against his chest.
function mouth(I, feet) {
  const low = ease(-0.121, -0.079, feet);
  return V(I.at.x, feet + I.at.y + 0.013 * (1 - low), I.at.z + 0.014);
}
// Where the thing is. M: where the mouth really is, a little behind what was wanted.
export function stowAt(P, u, M, table, feet) {
  const N = P.in, w = P.w, c0 = P.shape.mid, q = table.q.clone(), S = sackFor(P, u, table, feet), m = V();
  if (N.pulls) {
    lyingAt(P, u, table, feet, m);
    q.slerp(N.end, ease(0.22, 0.46, u)).premultiply(roll.setFromAxisAngle(V(0, 0, 1), 0.035 * effort(N, u)));
    const up = raised(N, u);
    if (up) { q.premultiply(roll.setFromUnitVectors(N.way, S.way)); m.lerp(c1.copy(M).addScaledVector(S.way, N.half + 0.018), ease(0, 0.3, up)); m.y = max(m.y, feet + reach(P.shape, q, up3) + 0.002); }
    return { p: m.sub(c0.clone().applyQuaternion(q)), q, s: 1 };
  }
  const inn = inside(N, u), up = ease(g + 0.01, g + 0.09, u), go = ease(g + 0.07, 0.685, u), I = INTO[N.kind], still = mouth(I, feet);
  // It is heavier than it looked: it comes, sinks back, is caught, and then goes over low.
  const tug = ease(g - 0.02, g + 0.02, u) * (1 - ease(g + 0.03, g + 0.06, u)), sink = bump(g + 0.065, g + 0.16, u);
  m.copy(c0).applyQuaternion(table.q).add(table.p); m.y += 0.011 * up + 0.003 * tug - (0.005 + 0.008 * w) * sink;
  if (N.slim) q.slerp(N.end, ease(g + 0.05, 0.67, u)).premultiply(roll.setFromUnitVectors(N.way, N.way.clone().lerp(S.way, inn).normalize())); // its end first, and it leans with the sack
  else q.premultiply(roll.setFromAxisAngle(V(0, 0, 1), 0.07 * sin(23 * (u - g)) * up * (1 - inn) + 0.35 * ease(0.6, 0.7, u) + 1.1 * inn));
  const over = still.clone().addScaledVector(N.way, -(N.half + 0.006)), miss = bump(0.6, 0.7, u);
  m.lerp(over, go); m.y += 0.003 * bump(g + 0.08, 0.68, u); m.add(c1.set(0.004, 0.002, -0.002).multiplyScalar(miss));
  m.x += 0.0008 * (up - inn) * sin(u * 61); m.y += 0.0007 * (up - inn) * sin(u * 49);
  // In the sack it goes where the sack goes, and lies on the ground in it.
  const deep = M.clone().addScaledVector(S.way, N.half + (N.slim ? 0.006 : 0.024)); m.lerp(deep, inn);
  const free = P.pinch ? ease(g, g + 0.025, u) : 1;
  m.y = max(m.y, feet + reach(P.shape, q, up3) + 0.002 * free);
  if (free < 1) m.lerp(c1.copy(c0).applyQuaternion(table.q).add(table.p), 1 - free);
  return { p: m.sub(c0.clone().applyQuaternion(q)), q, s: 1 };
}
export const hugs = (P, u) => (P.in.pulls ? ease(0.15, 0.25, u) : ease(0.5, 0.56, u));

// ---- his hands on it. K: what src/hands/hands.js lends.
export function makeStow(K) {
  const { between, shaped, pose, onFood, beside, FINGERS, left, right, rim } = K;
  // One hand comes first, open, touches, and only then closes. Then the other.
  function comes(hand, G, F, S, a, touch, u, pinch) {
    const goal = onFood(hand, G, F, 0.02 * (1 - ease(touch - 0.13, touch, u))), e = ease(a, touch - 0.015, u), way = goal.p.clone().sub(S.p), set = ease(0, a + 0.1, u) * (1 - ease(touch - 0.1, touch + 0.06, u));
    let h = { p: S.p.clone().lerp(goal.p, e), q: S.q.clone().slerp(goal.q, ease(a + 0.02, touch - 0.03, u)), curl: S.curl, thumb: S.thumb };
    h.p.y += 0.007 * sin(PI * e) * (1 - e);
    if (pinch) h.p.y += 0.0033 * e * (1 - ease(touch, touch + 0.087, u));
    hand.ahead.copy(way).multiplyScalar(0.11 * set); hand.ahead.y += 0.0025 * set;
    return shaped(shaped(h, FINGERS.open, ease(a, touch - 0.09, u)), G, (i, j) => ease(touch - 0.018 + 0.007 * i, touch + 0.06 + 0.006 * i + 0.01 * j, u));
  }
  return function (P, u, F, M, sack) {
    const N = P.in, large = !!N.pulls, small = !large, wedge = N.kind === "middle", first = large ? N.pulls[0][0] : 0, last = large ? N.pulls.at(-1)[1] : 0, out = {}, S = P.start, came = (what, s) => ((P.came ??= {})[what + s] ??= u), since = (what, s, long) => { const at = came(what, s); return at < 0.05 ? 1 : ease(at, at + long, u); },
      // Known only when he is already on his way (he is in a hurry): then the hand goes over to it, it is not there at once.
      hold = (h, s) => {
        const first = P.grips[s];
        if (!first || !P.lesser[s] || large) return first;
        const t = under(u - (h === left ? 0.012 : 0)) * since("under", s, 0.1);
        const grip = K.blend(first, P.lesser[s], t);
        if (P.pinch && t > 0 && t < 1 && h === right) grip.arm.addScaledVector(grip.out, 0.001 * sin(PI * t));
        return grip;
      };
    const pull = P.w * ease(g - 0.01, g + 0.05, u) * (1 - ease(0.66, 0.78, u));
    // At the neck: both hands gather the rim, the left keeps it, the right draws the cord out to its side.
    const neck = (hand, off) => { const a = pose(V(), V(-hand.k * 0.62, -0.35, -0.7), V(-hand.k * 0.6, -0.55, 0.35), hand, FINGERS.hem); a.p.copy(M).add(off).sub(hand.palm.clone().applyQuaternion(a.q)); return a; };
    const gather = ease(0.87, 0.94, u), cord = ease(0.945, 0.99, u);
    { // the right one: on the thing until it is in
      const G = hold(right, "R"); let h = G ? comes(right, G, F, S.R, 0.03, 0.23, u, P.pinch) : S.R; const late = G ? since("grip", "R", 0.16) : 1; if (late < 1) h = between(S.R, h, late);
      right.ahead.y -= 0.008 * pull; right.load = pull;
      if (G && P.push && !small) { const slide = ease(first + 0.09, first + 0.19, u); if (slide) h = between(h, onFood(right, P.push, F, 0.004 * sin(PI * slide)), slide); if (slide > 0 && slide < 1) h = beside(h, right, P, F, sin(PI * slide)); }
      // Out of the tipped palm it rolls by itself.
      if (small && u > 0.695) { const stay = onFood(right, G ?? P.grips.R, K.foodAt(P, min(u, 0.725))); h = shaped({ ...stay, curl: h.curl, thumb: h.thumb }, FINGERS.open, ease(0.7, 0.75, u)); }
      const lets = large ? ease(last + 0.015, last + 0.1, u) : ease(0.74, 0.82, u);
      if (lets) { h = between(shaped(h, FINGERS.open, ease(0, 0.4, lets) * 0.7), neck(right, large ? V(0.012, 0.004, 0.006) : V(0.034, -0.004, 0.018)), lets, ease(0.55, 1, lets)); h.p.add(V(0.012, 0.012, 0.004).multiplyScalar(sin(PI * lets))); }
      if (gather && (!large || wedge)) h = between(h, neck(right, V(0.01, 0.003, 0.006)), gather);
      if (cord) h.p.add(V(0.02, 0.009, 0.008).multiplyScalar(cord));
      out.R = h;
    }
    { // the left one: a large thing it never holds, it goes for the sack at once
      const G = hold(left, "L"), a = large ? 0.03 : P.pinch ? 0.466 : 0.439, b = large ? first - 0.23 : 0.627; let h = S.L;
      if (!large) { h = G ? comes(left, G, F, S.L, 0.066, 0.281, u, P.pinch) : S.L; const late = G ? since("grip", "L", 0.16) : 1; if (late < 1) h = between(S.L, h, late); }
      left.load = large ? 0.5 * effort(N, u) : pull; if (large) left.ahead.set(0.004, 0, -0.004).multiplyScalar(left.load); else left.ahead.y -= 0.008 * pull;
      const off = ease(a, b, u);
      if (off) { h = between(shaped(h, FINGERS.open, ease(a - 0.02, a + 0.04, u)), rim(left, sack.way, large ? 1 - raised(N, u) : 0), off, ease(b - 0.04, b + 0.02, u)); if (!large) h = beside(h, left, P, F, sin(PI * off)); }
      // Come around the forward knee when the left hand goes for the rim.
      if (!large) h.p.x -= 0.012 * sin(PI * off);
      if (gather) h = between(h, neck(left, V(-0.008, -0.004, 0.006)), gather);
      out.L = h;
    }
    return { ...out, food: F };
  };
}
