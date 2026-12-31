// Use the house's real open sack, packing algorithm and hand targets. Its
// normal settler knows the kitchen furniture. Here the settler sees only the
// actual landing, rails, props and (once lowered) the gangway.
import * as T from "three";
import { createPile, SMALL } from "../../pile.js";
import { clamp, smooth, wrap } from "../measure.js";
import { site } from "../setdown.js";
import { borrow } from "./cargo.js";
import { fittings } from "./fittings.js";

import { openTravelBag } from "../../hearth/travel-bag.js";
export function travellingBag(kit, root, state, g, food) {
  const sewn = openTravelBag(kit, root, state, g, food, fittings, site);
  if (sewn) return sewn;
  const nest = borrow(state.stash.nest), bed = nest.children[1];
  const inspect = fittings(kit, nest, g);
  root.add(nest);
  nest.visible = false;
  const { input } = state, p = g.player, pile = createPile(food);
  const spot = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
  const here = new T.Vector3(), previous = new Map();
  const half = new T.Vector3(), across = new T.Vector3(), centre = new T.Vector3();
  const stored = new T.Quaternion();
  let target = null, floor = .008, moving = null;
  function room() {
    target = site(g);
    return !!target;
  }
  function aim(camera, dt) {
    const t = g.keep.open;
    bag.open = smooth(0, 1, t);
    if (!t || g.mode !== "play") {
      nest.visible = false;
      bag.pick = -1;
      bag.over = null;
      bag.reach = 0;
      moving = target = null;
      previous.clear();
      return;
    }
    if (g.keep.laid) target = g.keep.laid;
    if (!target && !room()) return;
    const yaw = target.yaw, s = bag.open, c = Math.cos(yaw), a = Math.sin(yaw);
    input.yaw += wrap(yaw - input.yaw) * (1 - Math.exp(-dt / .08));
    const eye = Math.min(.172, target.roof - .015);
    here.set(target.x + .074 * a, target.y + eye - .022 * Math.sin(Math.PI * s), target.z + .074 * c);
    camera.position.lerp(here, s);
    camera.quaternion.slerp(q.setFromEuler(e.set(-.93, yaw, 0, "YXZ")), s);
    const fold = 1 - smooth(.2, .85, t), wide = smooth(.45, 1, t);
    nest.position.set(target.x + (-.075 * c + .07 * a) * fold,
      target.y + (.03 + .018 * Math.sin(Math.PI * s)) * fold, target.z + (.075 * a + .07 * c) * fold);
    nest.rotation.set(.35 * fold, yaw + .9 * fold, .3 * fold, "YXZ");
    nest.scale.set(.42 + .58 * wide, .86 + .14 * wide, .5 + .5 * wide);
    nest.visible = t > .35;
    nest.updateMatrixWorld();
    bag.left.set(-.071, .1, 0).applyMatrix4(nest.matrixWorld);
    bag.right.set(.071, .1, 0).applyMatrix4(nest.matrixWorld);
  }
  function arrange(dt) {
    if (!target || !bag.open) return;
    const a = p.act?.kind === "out" ? p.act : null;
    const heap = pile(p.bag.filter((it) => it !== a?.item).map((it) => it.name));
    const y = Math.max(.004, .012 + .08 * p.purse.filled - heap.high);
    floor += (y - floor) * (previous.size ? 1 - Math.exp(-dt / .12) : 1);
    bed.position.y = floor;
    if (g.keep.open > .5) for (const it of heap.list) {
      // Keep the packed transform separate from the one used for loose
      // and carried things. When a support is pulled out from beneath the
      // rest of the heap it settles in the sack, even if he turns.
      spot.set(it.x, floor + it.y, it.z);
      let packed = previous.get(it.name);
      if (!packed) {
        packed = { at: spot.clone(), turn: it.q.clone() };
        previous.set(it.name, packed);
      } else {
        const settle = 1 - Math.exp(-dt / .087);
        packed.at.lerp(spot, settle);
        packed.turn.slerp(it.q, settle);
      }
    }
    const under = g.keep.open > .8 && !p.act ? heap.at(input.handX, -input.handY) : null;
    bag.pick = under ? g.items.findIndex((i) => i.name === under.name) : -1;
    bag.over = under?.name;
    inspect(g.items[bag.pick]);
    bag.both = 0;
    if (a) return lift(a);
    moving = null;
    for (const name of previous.keys()) {
      if (!heap.list.some((it) => it.name === name)) previous.delete(name);
    }
    const initial = bag.reach < .02;
    bag.reach += ((under ? 1 : 0) - bag.reach) * (1 - Math.exp(-dt / .07));
    if (under) {
      // The house pile supplies a contact on the *top* of the chosen
      // mesh. Its origin can be at the bottom, several cm below the rind.
      // The first displayed frame may already show a fully open mouth.
      spot.set(under.x, floor + under.y, under.z).applyMatrix4(nest.matrixWorld);
      bag.hand.lerp(spot, initial ? 1 : 1 - Math.exp(-dt / .05));
    } else if (bag.reach < .01) bag.hand.copy(bag.right);
  }
  // The normal hand pass relaxes the scale of released objects each
  // frame. Apply the heap's measured scale after that pass, so the rind
  // stays inside the mouth and under the fingertips even on long frames.
  function contents() {
    if (!nest.visible || g.keep.open <= .5) return;
    const scale = SMALL * (.6 + .4 * smooth(.45, 1, g.keep.open));
    for (const it of p.bag) {
      if (it === moving?.it || it.away || it.inHand) continue;
      const packed = previous.get(it.name);
      if (!packed) continue;
      const o = food.get(it.name);
      o.visible = true;
      o.position.copy(packed.at).applyMatrix4(nest.matrixWorld);
      o.quaternion.copy(nest.quaternion).multiply(packed.turn);
      o.scale.setScalar(scale);
    }
  }
  function lift(a) {
    const it = a.item, o = food.get(it.name), u = clamp((a.t - .14) / .72);
    const mid = it.size[1] * .5;
    if (moving?.it !== it) {
      const packed = previous.get(it.name);
      const turn = nest.quaternion.clone();
      spot.set(0, floor + .009, 0);
      if (packed) { spot.copy(packed.at); turn.multiply(packed.turn); }
      const start = spot.applyMatrix4(nest.matrixWorld).clone()
        .add(half.set(0, SMALL * mid, 0).applyQuaternion(turn));
      moving = { it, o, start, turn };
    }
    const m = moving, s = smooth(.2, .94, u), wide = Math.max(it.size[0], it.size[2]);
    const up = smooth(0, .47, u), down = smooth(.57, 1, u);
    const high = Math.max(m.start.y, nest.position.y + .106 + mid);
    const y = m.start.y + (high - m.start.y) * up + (a.from.y + mid - high) * down;
    centre.set(m.start.x + (a.from.x - m.start.x) * s, y, m.start.z + (a.from.z - m.start.z) * s);
    stored.copy(m.turn).slerp(q.setFromEuler(e.set(0, it.turn, 0)), smooth(.1, .85, u));
    m.scale = SMALL + (1 - SMALL) * smooth(.15, .9, u);
    m.at = spot.copy(centre).sub(half.set(0, mid * m.scale, 0).applyQuaternion(stored));
    m.show = a.t < .86;
    bag.reach = a.t < .86 ? Math.max(bag.reach, smooth(0, .12, a.t)) : 1 - smooth(.86, 1, a.t);
    across.copy(bag.right).sub(bag.left).normalize();
    bag.hand.copy(centre).addScaledVector(across, wide * .212 * m.scale);
    bag.hand.y += mid * .7;
    bag.other.copy(centre).addScaledVector(across, -wide * .4 * m.scale);
    bag.other.y += mid * .3;
    bag.both = wide > .1 ? bag.reach : 0;
    put();
  }
  function put() {
    if (!moving?.show) return;
    const { o, at, scale } = moving;
    o.visible = true;
    o.position.copy(at);
    o.quaternion.copy(stored);
    o.scale.setScalar(scale);
  }
  const bag = {
    open: 0, reach: 0, pick: -1, over: null, both: 0,
    hand: new T.Vector3(), left: new T.Vector3(), right: new T.Vector3(), other: new T.Vector3(),
    room, aim, arrange, contents, put,
  };
  return bag;
}
