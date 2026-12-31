// The original sleeping nook is the way out of a House heist. The cloth sack,
// wick, hunger, pursuit and jar are Blood's. Finds go in a separate sewn lining.
import { FOOD, HOME } from "../layout.js";
import { FINDS, small } from "./catalog.js";
import { empty, fit, stackOf } from "./grid.js";
import { reward } from "./ledger.js";

export const WICK = { x: 0.6142, z: 2.5 };
const CORK = FOOD.findIndex((f) => f.name === "cork"), THREAD = FOOD.findIndex((f) => f.name === "thread");
const LINE = { x: -0.7, y: 0.82, z: 0.12 };

// Metres. A low-risk first trip gives the parts for wraps. The key lies
// on a noisy patch of bone, the spoon on the table within reach of a giant.
const places = [
  ["wax", 1.34, 0, 1.54, 0.025],
  ["red_thread", 1.44, 0, 1.12, 0.03],
  ["copper_wire", 0.94, 0, 1.43, 0.09],
  ["brass_key", 0.62, 0, 1.17, 0.19],
  ["silver_spoon", -0.79, 0.82, -0.1, 0.33],
  ["mirror_shard", -2.51, 0.45, 2.38, 0.12],
  ["wax", -4.25, 0.34, 1.54, 0.025],
  ["copper_wire", -6.86, 0.64, -2.32, 0.09],
];

export function houseFinds(seed) {
  return places.map(([itemId, x, y, z, loud], i) => ({
    id: "house:" + seed + ":" + i, itemId, quantity: 1, x, y, z, loud, owner: null, version: 0,
  }));
}
export const atHome = (p) => p.x > HOME.x[0] && p.x < HOME.x[1] && p.z > HOME.z[0] && p.z < HOME.z[1];

export function atWick(p, yaw) {
  const x = WICK.x - p.x, z = WICK.z - p.z, d = Math.hypot(x, z);
  return d < 0.17 && -x * Math.sin(yaw) - z * Math.cos(yaw) > 0.7 * d;
}

export function nearFind(game, finds, yaw) {
  const p = game.player;
  if (game.mode !== "play" || !game.body.hasSack || p.act || p.climbing || p.carrying || p.purse.looking || !p.grounded || game.near) return null;
  let near = null, best = 0.155;
  for (const it of finds) {
    if (it.owner || Math.abs(it.y - p.y) > 0.15) continue;
    const x = it.x - p.x, z = it.z - p.z, d = Math.hypot(x, z);
    if (d < best && (d < 0.065 || -x * Math.sin(yaw) - z * Math.cos(yaw) > 0.15 * d)) best = d, near = it;
  }
  return near;
}

export function packFinds(finds) {
  const arrange = (items) => {
    const lining = empty("lining");
    for (const f of items) if (fit("lining", lining, stackOf(f.itemId))) return null;
    return lining;
  };
  // Never lose space to the order in which the pieces were picked up.
  // Try long and wide pieces first if the simple sewn rows didn't work.
  const area = (f) => FINDS[f.itemId].size[0] * FINDS[f.itemId].size[1];
  return arrange(finds) ?? arrange([...finds].sort((a, b) => area(b) - area(a)));
}

export function traveller(ticket, game) {
  return { id: ticket.actorId, ticket, game, using: false, picks: [], carried: 0, meals: 0, message: "", plan: null };
}

function claim(actor, find) {
  if (find.owner) return;
  const item = FINDS[find.itemId];
  if (!packFinds([...actor.picks, find])) {
    actor.message = "Sack lining full. Carry it home first.";
    return;
  }
  find.owner = actor.id;
  actor.picks.push(find);
  actor.carried += item.grams;
  actor.message = item.title + " \u00b7 in the lining";
}

// A click names the physical piece and its last known version. The authority
// supplies the position, noise, inventory and worn kit at the next Blood tick.
// An old click cannot drop a piece again, even if the same thief got it back.
export function handleFind(actor, { op, id, version }) {
  const f = actor.picks.find((f) => f.id === id && f.version === version && f.owner === actor.id);
  if (!f || actor.plan) return "Check the lining again.";
  if (op === "tuck") {
    if (!small(f.itemId) || !actor.ticket.progression.equippedIds.includes("false_bottom")) return "It won't fit under the flap.";
  } else if (op !== "lay") return "The stitching holds.";
  actor.plan = { op, f };
}

function handle(actor, finds, { op, f }) {
  const { game: g, picks } = actor, p = g.player;
  if (g.mode !== "play" || !g.body.hasSack || p.act || p.climbing || p.carrying || !p.grounded ||
    p.purse.looking || g.body.slip) {
    actor.message = "Stand on firm ground with a free hand and the sack closed.";
    return;
  }
  const title = FINDS[f.itemId].title;
  if (op === "tuck") {
    picks.splice(picks.indexOf(f), 1);
    picks.unshift(f);
    actor.message = title + " · under the false bottom";
  } else {
    // Set it within a toe's reach. Never push pieces through walls, stack two
    // models in the same place, or spawn a second copy for the other thief.
    const { x, y, z, yaw } = p;
    if (finds.some((it) => !it.owner && Math.abs(it.y - y) < 0.04 && Math.hypot(it.x - x, it.z - z) < 0.052)) {
      actor.message = "Take a step. Another find is in the way.";
      return;
    }
    picks.splice(picks.indexOf(f), 1);
    actor.carried -= FINDS[f.itemId].grams;
    Object.assign(f, { owner: null, x, y, z, turn: yaw });
    actor.message = title + " · at your feet";
  }
  f.version++;
  const loud = op === "tuck" ? .015 : f.loud;
  g.monster.hear(loud, p);
  g.events.push({ type: loud > .05 ? "clink" : "stow", x: p.x, y: p.y, z: p.z, loud,
    weight: FINDS[f.itemId].grams / 100, laid: op === "lay" ? f.itemId : undefined });
}

// In the original rules the light after the Walker blows out the table
// candle is keyed to the grab counter. Borrow that light for the companion
// without using up their own first chance. If their hand closes this tick,
// replay only that contact with the actual counter and keep Blood's result.
function inDimKitchen(actor, dt, wish, weight) {
  const g = actor.game;
  if (!actor.candleOut || g.night.grabs || g.mode !== "play") return g.update(dt, wish, weight);
  const bytes = g.bytes();
  actor.before ??= new Uint8Array(bytes.length);
  actor.before.set(bytes);
  g.night.grabs = 1;
  const waiting = g.update(dt, wish, weight);
  if (g.mode === "caught") {
    g.restore(actor.before);
    return g.update(dt, wish, weight);
  }
  g.night.grabs = 0;
  return waiting;
}

function equipment(actor, dt, wish) {
  const { game: g, ticket, carried } = actor, { keep: k, player: p } = g;
  const kit = ticket.progression.equippedIds;
  const walk = g.mode === "play" && !p.act && !g.body.slip && !wish.drop && !wish.take && !wish.look && !wish.use;
  const weight = walk && g.body.hasSack ? carried / 500 : 0;
  // Reuse Blood's lining-underfoot rule for the movement step only. Neither a
  // physical cork nor a spare belt loop is granted. Never replace a needle.
  const belt = k.belt, slot = belt.find((b) => (b.value | 0) < 0) ??
    belt.find((b) => g.items[b.value]?.name !== "needle");
  const wraps = walk && kit.includes("felt_wraps") && !atHome(p) && g.night.clock < 599.8 &&
    slot && !belt.some((b) => b.value === CORK);
  const old = slot?.value;
  if (wraps) slot.value = CORK;
  // A pre-rigged line at the east edge of the table uses on_the_line in Blood.
  // The player's own manually thrown line can replace this one.
  if (kit.includes("spool") && !k.lineOn && !g.night.how) {
    Object.assign(k.line, LINE);
    k.lineOn = true;
    k.foot = 0;
  }
  const stashed = g.stash.length;
  const waiting = inDimKitchen(actor, dt, wish, weight);
  // Keep the original order bonus and consumption rules shared. Each
  // delivered mouthful can be used at the hatch only by its own carrier.
  for (const name of g.stash.slice(stashed)) actor.meals += g.items.find((it) => it.name === name).feeds;
  if (wraps && slot.value === CORK) slot.value = old;
  if (g.night.how && k.lineOn && k.line.x === LINE.x && k.line.z === LINE.z && kit.includes("spool")) {
    k.lineOn = false;
    if (!g.items[THREAD].home && !belt.some((b) => b.value === THREAD)) k.kept[THREAD].value = 0;
  }
  return waiting;
}

export function stepThief(actor, finds, dt, input, allBack = true) {
  const { game: g, plan } = actor, p = g.player;
  const wish = { ...input };
  actor.plan = null;
  if (plan) wish.take = wish.drop = wish.hold = wish.toss = wish.use = wish.look = false;
  const find = wish.take && !actor.using && !(wish.run && p.speed > 0.1) && nearFind(g, finds, wish.yaw);
  if (find) {
    claim(actor, find);
    actor.using = true;
  }
  if (actor.using) {
    wish.take = wish.drop = false;
    if (!wish.hold) actor.using = false;
  }
  // A shared wick cannot pull someone else out of an unfinished heist.
  if (atHome(p) && atWick(p, wish.yaw)) {
    if (!allBack) wish.hold = false;
    wish.drop = false;
  }
  if (g.mode === "over") wish.take = false;
  const waiting = equipment(actor, dt, wish);
  if (plan) handle(actor, finds, plan);
  if (find && find.owner === actor.id) {
    const { x, y, z, loud, itemId } = find;
    g.monster.hear(loud, find);
    g.events.push({ type: loud > 0.05 ? "clink" : "stow", x, y, z, loud, weight: FINDS[itemId].grams / 100 });
  }
  // Metal rattles against a running thief. Feed the very same sound into both
  // listeners through the exported Blood hear() function.
  if (g.body.hasSack && g.events.some((e) => e.type === "step" && e.run)) {
    const loud = actor.picks.reduce((v, f) => v + (f.itemId === "silver_spoon" ? 0.15 : f.itemId === "brass_key" ? 0.06 : 0), 0);
    if (loud) {
      g.monster.hear(loud, p);
      g.events.push({ type: "rattle", x: p.x, y: p.y, z: p.z, loud, weight: actor.carried / 100 });
    }
  }
  return waiting && !find;
}

export function houseReceipt(actor, result, food = actor.meals) {
  const { ticket, picks, game } = actor;
  const away = !game.body.hasSack && !atHome(game.body.sack);
  const protectedId = result === "caught" ? picks.find((f) => small(f.itemId))?.id : undefined;
  const extracted = result === "home" && away ? [] : picks;
  return reward(ticket, { id: "house", seed: ticket.seed, food, result, extracted, protectedId },
    (f) => f.owner === actor.id);
}
