// How he holds what next/food-rules lets him carry: the pot, the bowl and the pie in both arms, the
// lid of the pie, and the end of the string of sausages. Used by src/hands/hands.js, see take.mjs.
import { Matrix4, Quaternion, Vector3 } from "three";
import { grip } from "./hands/grip.js";
import { dishes, gripKey } from "./hands/grip-keys.js";

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), I = new Matrix4();
export const ARMS = new Set(["honey", "nuts", "pie"]);
// Out for it, towards the sack, and back: the sack is full. What planLoot makes of it, as a share of its movement.
const ease = (t) => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t);
export const full = (t) => 0.7 * (ease(t / 0.5) - ease((t - 0.64) / 0.36));

// The same finger pads stay on the surface through take, carry and
// release. Load travels through the shoulder instead of changing grip
// by interpolating a straight chord through the bowl or the pot.
const grips = new WeakMap();
export function sides(name, food, hands) {
  let keys = grips.get(hands[0]);
  if (!keys) grips.set(hands[0], keys = new Map());
  if (!keys.has(name)) {
    const pair = {};
    for (const hand of hands) pair[hand.s] = gripKey(hand, dishes[name][hand.s]);
    keys.set(name, pair);
  }
  return keys.get(name);
}

export function carried(name, food, hands) {
  return sides(name, food, hands);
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
  const last = new Map();
  return function (game, food, dt) {
    let lowering;
    for (const it of game.items) {
      if (!ARMS.has(it.name)) continue;
      const o = food.get(it.name);
      if (!o) continue;
      const l = last.get(it.name) ?? { p: o.position.clone(), q: o.quaternion.clone(), from: V(), start: new Quaternion(), t: 1, held: it.held };
      last.set(it.name, l);
      if (it.held !== l.held && !it.home && l.p.distanceTo(o.position) < 0.4) {
        // The held flag can change halfway between two interpolated
        // positions. Capture where the hands actually were. A fixed
        // error from this first tick can be half a pot height short
        // once the following tick reaches the new pose.
        l.from.copy(l.p);
        l.start.copy(l.q);
        l.t = 0;
        l.follow = !it.held && game.mode === "play" && l.p.y - game.player.y > 0.008;
      }
      l.held = it.held;
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt / 0.42);
        const e = 1 - ease(l.t);
        const arc = Math.min(0.006, Math.abs(l.from.y - o.position.y) * 0.11);
        o.position.lerp(l.from, e);
        o.position.y += arc * Math.sin(Math.PI * l.t) ** 2;
        o.quaternion.slerp(l.start, e);
        // Let the fingers support a pot all the way down. A new
        // action, a long step away or a fall frees both hands.
        if (l.follow) {
          const p = game.player;
          if (p.act || p.carrying || !p.grounded || it.home || game.mode !== "play"
              || Math.hypot(o.position.x - p.x, o.position.z - p.z) > 0.172
              || o.position.y < p.y - 0.006) l.follow = false;
          else lowering = { name: it.name, t: l.t };
        }
      }
      l.p.copy(o.position), l.q.copy(o.quaternion);
    }
    return lowering;
  };
}
