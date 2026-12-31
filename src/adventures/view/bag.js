// Use the house's real open sack, packing algorithm and hand targets. Its
// normal settler knows the kitchen furniture. Here the settler sees only the
// actual landing, rails, props and (once lowered) the gangway.
import * as T from "three";
import { settler } from "../../settle.js";
import { createPile, SMALL } from "../../pile.js";
import { clamp, smooth, wrap } from "../measure.js";
import { borrow } from "./cargo.js";

export function travellingBag(root, state, g, food) {
  const nest = borrow(state.stash.nest), bed = nest.children[1];
  root.add(nest);
  nest.visible = false;
  const { input } = state, p = g.player, pile = createPile(food);
  const spot = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
  const here = new T.Vector3(), previous = new Map();
  let search, bridge, target = null, floor = .008, moving = null;
  function room() {
    if (bridge !== g.level.shortcut.active) {
      bridge = g.level.shortcut.active;
      search = settler(g.level.boxes.filter((b) => b.active));
    }
    const around = g.items.filter((i) => !i.bagged && !i.away && !i.inHand &&
      i.y >= p.y - .05 && i.y < p.y + .13).map((i) => ({ x: i.x, z: i.z, r: .39 * Math.max(i.size[0], i.size[2]) }));
    target = search(p, p.yaw, .172 - .088 * g.body.low, around);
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
    floor += (y - floor) * (1 - Math.exp(-dt / .12));
    bed.position.y = floor;
    if (g.keep.open > .5) for (const it of heap.list) {
      const o = food.get(it.name);
      o.visible = true;
      o.position.set(it.x, floor + it.y, it.z).applyMatrix4(nest.matrixWorld);
      o.quaternion.copy(nest.quaternion).multiply(it.q);
      o.scale.setScalar(SMALL);
      previous.set(it.name, o.position);
    }
    const under = g.keep.open > .8 && !p.act ? heap.at(input.handX, -input.handY) : null;
    bag.pick = under ? g.items.findIndex((i) => i.name === under.name) : -1;
    bag.over = under?.name;
    bag.both = 0;
    if (a) return lift(a);
    moving = null;
    bag.reach += ((under ? 1 : 0) - bag.reach) * (1 - Math.exp(-dt / .07));
    if (under) {
      const at = food.get(under.name).position;
      spot.set(at.x, at.y + .006, at.z);
      bag.hand.lerp(spot, bag.reach < .1 ? 1 : 1 - Math.exp(-dt / .05));
    } else if (bag.reach < .01) bag.hand.copy(bag.right);
  }
  function lift(a) {
    const it = a.item, o = food.get(it.name), u = clamp((a.t - .14) / .72);
    if (moving?.it !== it) moving = {
      it, o, start: (previous.get(it.name) ?? nest.position).clone(), turn: o.quaternion.clone(),
    };
    const m = moving, s = smooth(.2, .94, u), wide = Math.max(it.size[0], it.size[2]);
    const up = smooth(0, .47, u), down = smooth(.57, 1, u);
    const high = Math.max(m.start.y, nest.position.y + .121);
    const y = m.start.y + (high - m.start.y) * up + (a.from.y - high) * down;
    m.at = spot.set(m.start.x + (a.from.x - m.start.x) * s, y, m.start.z + (a.from.z - m.start.z) * s);
    m.ending = q.setFromEuler(e.set(0, it.turn, 0));
    m.u = u;
    m.show = a.t < .86;
    bag.reach = smooth(0, .12, a.t) * (1 - smooth(.86, 1, a.t));
    bag.hand.copy(m.at).addScaledVector(bag.right.clone().sub(bag.left), wide * .91);
    bag.hand.y += it.size[1] * .76;
    bag.other.copy(m.at).addScaledVector(bag.left.clone().sub(bag.right), wide * 2.8);
    bag.other.y += it.size[1] * .5;
    bag.both = wide > .1 ? bag.reach : 0;
    put();
  }
  function put() {
    if (!moving?.show) return;
    const { o, at, u, turn, ending } = moving;
    o.visible = true;
    o.position.copy(at);
    o.quaternion.copy(turn).slerp(ending, smooth(.1, .85, u));
    o.scale.setScalar(SMALL + (1 - SMALL) * smooth(.15, .9, u));
  }
  const bag = {
    open: 0, reach: 0, pick: -1, over: null, both: 0,
    hand: new T.Vector3(), left: new T.Vector3(), right: new T.Vector3(), other: new T.Vector3(),
    room, aim, arrange, put,
  };
  return bag;
}
