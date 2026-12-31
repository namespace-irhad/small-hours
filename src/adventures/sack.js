// Cargo has two names. The ASCII cargo ID crosses the threshold into Hearth.
// The local name chooses a house-sized object and its existing hand grips.
// The tide ring and crumb of sun are memories. They can never be sold.
import { FOOD } from "../layout.js";
import { STEP, THIEF, clamp, distance, flat, here, pt } from "./measure.js";
import { beside, clearOfGoods, outline, shed, site, supported } from "./setdown.js";

const forms = {
  brass_key: ["key", 22 / 120, 0.14],
  red_thread: ["thread", 4 / 120, 0],
  mirror_shard: ["watch", 18 / 120, 0.024],
  copper_wire: ["thimble", 8 / 120, 0.035],
  wax: ["cork", 6 / 120, 0],
  silver_spoon: ["spoon", 34 / 120, 0.19],
  tide_ring: ["ring", 0.31, 0.065],
  sun_crumb: ["marble", 0.055, 0],
};
export const memoryIds = ["tide_ring", "sun_crumb"];
export const equipmentIds = ["felt_wraps", "false_bottom", "spool"];
export const tradeIds = Object.keys(forms).filter((name) => !memoryIds.includes(name));
const capacity = 21;
const far = (it) => Math.max(it.size[0], it.size[2]) * 0.32;
export const entry = (it) => ({ id: it.id, itemId: it.cargo, quantity: 1 });

// The first small find under the spring. Set it down to free the clip
// for the next one. The picture and the receipt must agree about which.
export function tucked(g, owns) {
  if (!g.gear.has("false_bottom")) return null;
  const pocket = g.body.hasSack ? g.player.bag : g.body.left;
  return pocket.find((it) => it.trade && it.room === 1 && (!owns || owns(it))) ?? null;
}

export function makeItems(level, previous) {
  const items = [];
  for (const slot of level.pickups) {
    const { cargo } = slot, memory = memoryIds.includes(cargo);
    if (memory && previous.includes(cargo)) continue;
    const [name, weight, clink = 0] = forms[cargo] ?? [cargo];
    const form = FOOD.find((f) => f.name === name);
    const id = level.id + ":" + level.seed + ":" + slot.slot;
    items.push({
      ...slot, id, name, memory, trade: tradeIds.includes(cargo), size: form.size,
      weight: weight ?? form.weight, room: form.room, feeds: form.feeds, clink,
      bagged: false, inHand: false, flying: false, asleep: true, away: false,
      vx: 0, vy: 0, vz: 0, turn: slot.turn, at: [slot.x, slot.y, slot.z],
    });
  }
  return items;
}

function weigh(g) {
  const p = g.player;
  p.load = 0;
  p.purse.fresh = 0;
  p.purse.filled = 0;
  g.clink = 0;
  for (const i of p.bag) {
    p.load += i.weight;
    p.purse.fresh += i.feeds;
    p.purse.filled += i.room;
    g.clink += i.clink;
  }
  p.motionLoad = clamp(p.load + g.gear.size * 0.03);
  p.purse.filled /= capacity;
  p.purse.shown = 2.2;
  p.purse.refused = -1;
  p.bagged = p.bag.length;
}

function takeOut(g, it) {
  const bag = g.player.bag, index = bag.indexOf(it);
  if (index >= 0) bag.splice(index, 1);
  it.bagged = false;
  weigh(g);
}

export function loseClaim(g, it) {
  if (g.player.act?.item === it) g.player.act = null;
  if (it.bagged) takeOut(g, it);
  const left = g.body.left.indexOf(it);
  if (left !== -1) {
    g.body.left.splice(left, 1);
    g.body.inside = g.body.left.reduce((n, it) => n + it.room, 0) / capacity;
  }
  it.away = true;
  it.inHand = it.flying = false;
}

export function carry(g, it) {
  it.bagged = true;
  it.inHand = it.away = it.flying = false;
  g.player.bag.push(it);
  weigh(g);
}

// A reachable object spans an arc in front of the thief. At his toes he
// bends over a little farther. Never reach through a slab or around a post.
export function within(g, it, reach, rise = 0.01, facing = true) {
  const p = g.player, d = flat(it, p), y = it.y + rise, eye = THIEF.eye - 0.088 * g.body.low;
  if (d > reach || y - p.y > eye + 0.048 || p.y - y > 0.041) return false;
  if (facing && d > 0.062 && (p.x - it.x) * Math.sin(p.yaw) + (p.z - it.z) * Math.cos(p.yaw) < 0.16 * d) return false;
  return g.space.clear(pt(p.x, p.y + eye, p.z), pt(it.x, y, it.z), 0.001);
}

export function nearby(g) {
  const p = g.player;
  let best = null, score = Infinity;
  if (g.body.hasSack) for (const it of g.items) {
    if (it.bagged || it.inHand || it.away || it.flying || !within(g, it, 0.14 + far(it), it.size[1] * 0.52)) continue;
    const d = distance(it, p) - far(it) - 0.24 * ((p.x - it.x) * Math.sin(p.yaw) + (p.z - it.z) * Math.cos(p.yaw));
    if (d < score) { best = it; score = d; }
  }
  return best;
}

export function dropSack(g) {
  const { player: p, body: b } = g;
  if (!b.hasSack || p.climbing || !p.grounded) return false;
  cancelAct(g);
  b.hasSack = false;
  b.inside = p.purse.filled;
  b.left = p.bag.splice(0);
  b.slip = 0.001;
  Object.assign(b.sack, shed(g));
  p.purse.looking = false;
  g.keep.open = 0;
  g.keep.laid = null;
  weigh(g);
  g.sound("sack", b.sack, 0.3);
  return true;
}

export function liftSack(g) {
  const b = g.body;
  if (b.hasSack || !within(g, b.sack, 0.16, 0.04, false)) return false;
  g.player.bag.push(...b.left.splice(0));
  b.hasSack = true;
  b.inside = 0;
  b.slip = 0;
  weigh(g);
  g.sound("stow", b.sack, 0.07);
  return true;
}

function act(g, kind, item, from, time) {
  g.player.act = { kind, item, from, t: 0, time, turn: item.turn ?? 0, food: g.items.indexOf(item) };
}

export function reachFor(g, it) {
  if (!g.body.hasSack) return;
  const purse = g.player.purse;
  if (it.room + Math.round(capacity * purse.filled) > capacity) {
    purse.refused = g.items.indexOf(it);
    purse.shown = 2;
    g.sound("refuse", g.player, 0.075);
    act(g, "full", it, here(it), 0.8);
    return;
  }
  act(g, "loot", it, here(it), 1.35 + 1.9 * it.weight);
  g.sound("rummage", g.player, 0.032);
}

export function unpack(g, index) {
  const it = g.items[index];
  if (!it || !g.player.bag.includes(it) || !g.keep.laid) return;
  const at = beside(g, it, g.keep.laid);
  if (!at) return crowded(g, it);
  act(g, "out", it, at, 1.15 + it.weight * 0.9);
}

function crowded(g, it) {
  const purse = g.player.purse;
  purse.refused = g.items.indexOf(it);
  purse.shown = .98;
  g.sound("refuse", g.player, .044);
}

export function toss(g) {
  if (!g.body.hasSack || g.crumb.flying) return;
  // As at home the three crumbs go first. Never throw away a memory by
  // mistake. A small find secured under the spring also stays put.
  const safe = tucked(g);
  const it = g.body.crumbs > 0 ? g.crumb :
    g.player.bag.filter((i) => !i.memory && i !== safe)
      .sort((a, b) => (a.trade - b.trade) || a.feeds - b.feeds || a.weight - b.weight)[0];
  if (!it) return;
  act(g, "throw", it, here(g.player), 0.95 * (1 + it.weight));
  g.sound("rummage", g.player, 0.03);
}

function land(g, it, at) {
  Object.assign(it, at, { flying: false, inHand: false, asleep: true, vx: 0, vy: 0, vz: 0 });
  if (it.trade) g.publish("release", { ...entry(it), at: here(it) });
}

export function cancelAct(g) {
  const p = g.player, it = p.act?.item;
  if (it?.inHand) {
    it.inHand = false;
    if (it === g.crumb) g.body.crumbs++;
    else if (p.act.kind !== "loot" && !it.bagged) carry(g, it);
  }
  p.act = null;
}

export function handleSack(g, input) {
  const { player: p, body: b } = g, a = p.act, purse = p.purse;
  if (b.slip > 0 && (b.slip += STEP / 0.34) >= 1) b.slip = 0;
  if ((purse.shown = Math.max(0, purse.shown - STEP)) === 0) purse.refused = -1;
  const asking = input.look && b.hasSack && p.grounded && !p.climbing && (!a || a.kind === "out");
  if (asking && !g.keep.requested) {
    g.keep.laid = site(g, input.yaw);
    if (g.keep.laid) purse.refused = -1;
  }
  g.keep.requested = asking;
  purse.looking = !!(asking && g.keep.laid);
  g.keep.open = clamp(g.keep.open + STEP * (purse.looking ? 2.2 : -3));
  if (!g.keep.open) g.keep.laid = null;
  g.thrower.step(land);
  if (!a) return;
  const was = a.t, t = a.t = clamp(a.t + STEP / a.time);
  const it = a.item;
  if (a.kind === "loot") {
    if (input.run && (input.x || input.z) && t < 0.42) return cancelAct(g);
    if (was < 0.42 && t >= 0.42) {
      it.inHand = true;
      g.sound("take", it, 0.042 + it.clink, g.space.surface(it), it.name);
    }
    if (was < 0.86 && t >= 0.86) {
      carry(g, it);
      if (it.memory) {
        g.publish("clue", { name: it.cargo });
        if (!g.changed) g.publish("seam", { name: "theft", closed: true });
      } else if (it.trade) g.publish("loot", entry(it));
      else g.publish("food", { name: it.name });
      g.sound("stow", p, 0.03 + it.clink, g.space.surface(p), it.name);
    }
  } else if (a.kind === "out") {
    if (was < 0.3 && t >= 0.3) { takeOut(g, it); it.inHand = true; }
    if (was < 0.86 && t >= 0.86) {
      // A companion could have put a second object in that spot or tied
      // the gangway while his hand was still moving. Keep the original.
      const shape = outline(it);
      if (!supported(g, shape, a.from) || !clearOfGoods(g, it, shape, a.from)) {
        cancelAct(g);
        return crowded(g, it);
      }
      land(g, it, a.from);
      g.sound("place", it, .017 + it.clink * .37, g.space.surface(it), it.name);
    }
  } else if (a.kind === "throw") {
    if (was < 0.45 && t >= 0.45) {
      if (it === g.crumb) b.crumbs--;
      else takeOut(g, it);
      it.inHand = true;
    }
    if (was < 0.8 && t >= 0.8 && !g.thrower.launch(it)) {
      cancelAct(g);
      return g.sound("refuse", p, .042);
    }
  }
  if (t >= 1) p.act = null;
}
