// How he holds what next/food-rules lets him carry: the pot, the bowl and the pie in both arms, the
// lid of the pie, and the end of the string of sausages. Used by src/hands/hands.js, see take.mjs.
import { Matrix4, Quaternion, Vector3 } from "three";
import { grip, shapeOf } from "./hands/grip.js";

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), I = new Matrix4();
export const ARMS = new Set(["honey", "nuts", "pie"]);
// Out for it, towards the sack, and back: the sack is full. What planLoot makes of it, as a share of its movement.
const ease = (t) => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t);
export const full = (t) => 0.7 * (ease(t / 0.5) - ease((t - 0.64) / 0.36));

// Both hands from the sides, a little from his side of it, the fingers round to the far side.
const held = {};
export function sides(name, food, hands) {
  if (held[name]) return held[name];
  const shape = shapeOf(food.get(name)), half = shape.size.x / 2, out = {};
  // A wide dish he carries by its lower half, a pot round the belly.
  const y = shape.lo.y + (name === "pie" ? 0.022 : shape.size.y * 0.5);
  for (const hand of hands) {
    const k = hand.k, at = V(shape.mid.x + k * half * 0.7, y, shape.mid.z + half * 0.25), way = V(k, name === "pie" ? -0.25 : 0.05, 0.45).normalize();
    out[hand.s] = grip(hand, shape, I, -1, at, way, V(-k * 0.35, 0.05, -1).normalize(), { thumb: 0.35, spread: 0.05, flat: 0.5, ease: [0.4, 0.5] });
  }
  return (held[name] = out);
}
// Off the ground it is held otherwise: one hand under the heavy pot and one at its neck, the bowl
// from below with the thumbs up over its rim.
const borne = {};
export function carried(name, food, hands) {
  if (borne[name]) return borne[name];
  const G = sides(name, food, hands), shape = shapeOf(food.get(name)), s = shape.size, m = shape.mid, half = s.x / 2, out = {};
  for (const hand of hands) {
    const k = hand.k, ease = [0.4, 0.5];
    if (name === "honey" && k < 0) out[hand.s] = grip(hand, shape, I, -1, V(m.x - half * 0.15, shape.lo.y, m.z + half * 0.3), V(-0.35, -0.9, 0.3).normalize(), V(0.55, 0.05, -0.85).normalize(), { thumb: 0.2, spread: 0.08, flat: 0.5, ease });
    else if (name === "honey") out[hand.s] = grip(hand, shape, I, -1, V(m.x + half * 0.4, shape.lo.y + s.y * 0.8, m.z + half * 0.2), V(0.9, 0.12, 0.45).normalize(), V(-0.4, 0.05, -1).normalize(), { thumb: 0.4, spread: 0.05, flat: 0.4, ease });
    else if (name === "nuts") out[hand.s] = grip(hand, shape, I, -1, V(m.x + k * half * 0.7, shape.lo.y + s.y * 0.4, m.z + half * 0.3), V(k, -0.55, 0.4).normalize(), V(-k * 0.45, -0.1, -1).normalize(), { thumb: -0.25, spread: 0.06, flat: 0.5, ease, across: 0 });
    else out[hand.s] = G[hand.s];
  }
  return (borne[name] = out);
}

// The last sausage, as a rod along x with its end at 0: the rest of the string lies towards -x.
const ROD = 0.0125, rod = { mid: V(-0.02, 0, 0), size: V(0.1, 2 * ROD, 2 * ROD), away(p, n) {
  const x = Math.min(-0.004, Math.max(-0.1, p.x)), d = Math.hypot(p.x - x, p.y, p.z);
  n?.set(p.x - x, p.y, p.z).divideScalar(d || 1);
  return d - ROD;
} };
export function string(left, right) {
  const hold = (hand, x, out, f, thumb) => grip(hand, rod, I, -1, V(x, 0, 0), out.normalize(), f.normalize(), { thumb, spread: 0.02, flat: 0.3, ease: [0.6, 0.8], across: 0.4 });
  return {
    front: hold(right, -0.016, V(0.12, 0.8, -0.5), V(-0.5, 0.1, 0.85), -0.35),
    behind: hold(right, -0.016, V(0.3, 0.8, 0.5), V(-0.66, 0.1, -0.75), 0.2),
    second: hold(left, -0.05, V(0.1, 0.8, 0.5), V(-0.5, 0.1, -0.85), 0.25),
    side: 1, shape: rod,
  };
}

// What he lifts does not jump into his arms, and not out of them either.
export function gentle() {
  const last = new Map(), was = new Quaternion();
  return function (game, food, dt) {
    for (const it of game.items) {
      if (!ARMS.has(it.name)) continue;
      const o = food.get(it.name), l = last.get(it.name) ?? { p: o.position.clone(), q: o.quaternion.clone(), off: V(), spin: new Quaternion(), t: 1, held: it.held };
      last.set(it.name, l);
      if (it.held !== l.held && !it.home && l.p.distanceTo(o.position) < 0.4) l.off.subVectors(l.p, o.position), l.spin.copy(l.q).multiply(was.copy(o.quaternion).invert()), (l.t = 0);
      l.held = it.held;
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt / 0.42);
        const e = 1 - ease(l.t);
        o.position.addScaledVector(l.off, e), (o.position.y += 0.012 * Math.sin(Math.PI * l.t));
        o.quaternion.premultiply(was.identity().slerp(l.spin, e));
      }
      l.p.copy(o.position), l.q.copy(o.quaternion);
    }
  };
}
