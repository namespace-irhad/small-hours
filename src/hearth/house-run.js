// The original sleeping nook is the way out of a House heist. The cloth sack,
// wick, hunger, pursuit and jar are Blood's. Finds go in a separate sewn lining.
import { FOOD, HOME } from "../layout.js";
import { FINDS, POCKETS, small } from "./catalog.js";
import { stackOf } from "./grid.js";
import { pack } from "./packing.js";
import { patch } from "./scatter.js";
import { BEND, FIND, LAY, SUPPER, tracing, validTrace } from "./tracing.js";
import { reward } from "./ledger.js";

export const WICK = { x: 0.6142, z: 2.5 };
const CORK = FOOD.findIndex((f) => f.name === "cork"), THREAD = FOOD.findIndex((f) => f.name === "thread");
const LINE = { x: -0.7, y: 0.82, z: 0.12 };

// Metres. The last two columns are the turn in radians and the difference
// in mm between Blood's flat support and the carved plank or cobblestone.
// The bent tooth lies BETWEEN two noisy bones. The kitchen silver stays well
// clear of the old cutlery and the jar on this side of the table.
const places = [
  ["wax", 1.34, 0, 1.552, .025, 1.068, -17.5],
  ["red_thread", 1.446, 0, 1.132, .03, .406, -9.8],
  ["copper_wire", .994, 0, 1.442, .09, 1.988, -2],
  ["brass_key", .608, 0, 1.152, .19, 3.121, -6.6],
  ["silver_spoon", -.814, .82, -.795, .33, .883, -.6],
  ["mirror_shard", -2.51, .45, 2.38, .12, 1.348, -1.4],
  ["wax", -4.256, .34, 1.552, .025, 1.808, 1],
  ["copper_wire", -6.804, .64, -2.312, .09, 3.39, -1],
  // A second route through the crack in the hall. The pantry's spoon lies
  // lengthwise on the low shelf. The last has slipped under the raised trunk
  // beside the bed. At 13 cm a standing thief cannot follow it in there.
  ["red_thread", -3.388, 0, 1.776, .03, 3.85, 1.8],
  ["silver_spoon", -5.791, .4, 2.571, .33, 1.041, -5.9],
  ["silver_spoon", -4.706, 0, -3.122, .3, -1.502, -2.4],
  ["mirror_shard", -6.862, .5, -2.101, .12, 1.483, -1.4],
];

export function houseFinds(seed) {
  return places.map(([itemId, x, y, z, loud, turn, rest], i) => {
    // The same coin toss on both pages and on the relay. On some nights
    // the spoon is further along the shelf, beyond the egg.
    if (i === 9 && seed & 1) { z = 3.45; turn = 1.49; rest = -3; }
    if (i === 10 && seed & 2) { z = -3.54; rest = -2.7; }
    return { id: "house:" + seed + ":" + i, itemId, quantity: 1, x, y, z, loud, turn, rest, owner: null, version: 0 };
  });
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
  return pack("lining", finds.map(f => ({
    ...stackOf(f.itemId), claim: f.id, padded: !!f.padded,
  })));
}

export const clatter = f => f.padded ? 0 : f.itemId === "silver_spoon" ? .15 : f.itemId === "brass_key" ? .06 : 0;
export const contact = f => f.padded ? .029 : f.loud;
export const lastWax = pieces => pieces.findLast(f => f.itemId === "wax");

export function traveller(ticket, game) {
  return { id: ticket.actorId, ticket, game, using: false, picks: [], carried: 0, meals: 0,
    trace: tracing(game), message: "", plan: null };
}

function claim(actor, find) {
  if (find.owner) return;
  const item = FINDS[find.itemId];
  if (!packFinds([...actor.picks, find])) {
    const extra = actor.carried + item.grams - POCKETS.lining.grams;
    actor.message = (extra > 0 ? extra + " g too heavy" : "No room in the lining") + "   ·   I to set something down";
    return;
  }
  find.owner = actor.id;
  actor.picks.push(find);
  actor.carried += item.grams;
  actor.message = item.title + (clatter(find) ? "   ·   I to quiet it with wax" : "   ·   in the lining");
}

// A click names the physical piece and its last known version. The authority
// supplies the position, noise, inventory and worn kit at the next Blood tick.
// An old click cannot drop a piece again, even if the same thief got it back.
export function handleFind(actor, { op, id, version, wax }) {
  const f = actor.picks.find((f) => f.id === id && f.version === version && f.owner === actor.id);
  if (!f || actor.plan) return "Check the lining again.";
  if (op === "pad") {
    if (!clatter(f)) return "Only a bare key or spoon needs wax.";
    const piece = lastWax(actor.picks);
    if (!piece || piece.id !== wax?.id || piece.version !== wax?.version || piece.owner !== actor.id)
      return "Check the beeswax in the lining.";
    actor.plan = { op, f, piece };
    return;
  } else if (op === "tuck") {
    if (!small(f.itemId) || !actor.ticket.progression.equippedIds.includes("false_bottom")) return "It won't fit under the flap.";
  } else if (op !== "lay") return "The stitching holds.";
  actor.plan = { op, f };
}

function handle(actor, finds, { op, f, piece }) {
  const { game: g, picks } = actor, p = g.player;
  if (g.mode !== "play" || !g.body.hasSack || p.act || p.climbing || p.carrying || !p.grounded ||
    p.purse.looking || g.body.slip) {
    actor.message = "Stand on firm ground with a free hand and the sack closed.";
    return;
  }
  const title = FINDS[f.itemId].title;
  if (op === "pad") {
    // A single curl goes into the cut and a little on each exposed edge.
    // The rest of the warm wax is lost. The fitting lasts for this trip,
    // even if the other thief later picks the metal up.
    if (picks.indexOf(piece) < 0 || piece.owner !== actor.id || !clatter(f)) return;
    picks.splice(picks.indexOf(piece), 1);
    actor.carried -= FINDS.wax.grams;
    piece.owner = "spent";
    piece.version++;
    f.padded = true;
    actor.message = title + " · waxed for this night";
  } else if (op === "tuck") {
    picks.splice(picks.indexOf(f), 1);
    picks.unshift(f);
    actor.message = title + " · under the false bottom";
  } else {
    // Set it within a toe's reach. Never push pieces through walls, stack two
    // models in the same place, or spawn a second copy for the other thief.
    if (!patch(g, finds, p)(f)) {
      actor.message = "Take a step. There is no clear patch here.";
      return;
    }
    picks.splice(picks.indexOf(f), 1);
    actor.carried -= FINDS[f.itemId].grams;
    actor.message = title + " · at your feet";
  }
  f.version++;
  const loud = op === "lay" ? contact(f) : .015;
  const at = op === "lay" ? f : p;
  g.monster.hear(loud, at);
  g.events.push({ type: loud > .05 ? "clink" : "stow", x: at.x, y: at.y, z: at.z, loud,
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

function wrapSlot(g, kit) {
  if (!kit.includes("felt_wraps") || atHome(g.player) || g.night.clock >= 599.8) return;
  const belt = g.keep.belt;
  if (belt.some((b) => b.value === CORK)) return;
  return belt.find((b) => (b.value | 0) < 0) ?? belt.find((b) => g.items[b.value]?.name !== "needle");
}

// Used only on a disposable copy restored from a confirmed House frame.
// The unobserved walk export reads the same load and belt as move_player.
export function dressCopy(copy, kit, grams) {
  const slot = wrapSlot(copy, kit);
  if (slot) slot.value = CORK;
  copy.player.load += grams / 500;
}

function equipment(actor, dt, wish) {
  const { game: g, ticket, carried } = actor, { keep: k, player: p } = g;
  const kit = ticket.progression.equippedIds;
  const walk = g.mode === "play" && !p.act && !g.body.slip && !wish.drop && !wish.take && !wish.look && !wish.use;
  const weight = walk && g.body.hasSack ? carried / 500 : 0;
  // Reuse Blood's lining-underfoot rule for the movement step only. Neither a
  // physical cork nor a spare belt loop is granted. Never replace a needle.
  const belt = k.belt, slot = walk && wrapSlot(g, kit);
  const old = slot?.value;
  if (slot) slot.value = CORK;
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
  if (slot && slot.value === CORK) slot.value = old;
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
  if (actor.picks.length && g.mode === "play" && p.grounded && !p.climbing) {
    const at = actor.foothold ??= {};
    const here = g.body.hasSack ? p : g.body.sack;
    at.x = here.x;
    at.y = here.y;
    at.z = here.z;
    at.yaw = p.yaw;
  }
  const supper = actor.meals;
  const waiting = equipment(actor, dt, wish);
  if (plan) handle(actor, finds, plan);
  if (find && find.owner === actor.id) {
    const { x, y, z, itemId } = find, loud = contact(find);
    g.monster.hear(loud, find);
    g.events.push({ type: loud > 0.05 ? "clink" : "stow", x, y, z, loud, weight: FINDS[itemId].grams / 100 });
  }
  // Metal rattles against a running thief. Feed the very same sound into both
  // listeners through the exported Blood hear() function.
  if (g.body.hasSack && g.events.some((e) => e.type === "step" && e.run)) {
    const loud = actor.picks.reduce((v, f) => v + clatter(f), 0);
    if (loud) {
      g.monster.hear(loud, p);
      g.events.push({ type: "rattle", x: p.x, y: p.y, z: p.z, loud, weight: actor.carried / 100 });
    }
  }
  if (find?.owner === actor.id) actor.trace.mark(FIND, find.itemId);
  else if (plan?.op === "lay" && !plan.f.owner) actor.trace.mark(LAY, plan.f.itemId);
  else actor.trace.mark(actor.meals > supper ? SUPPER : BEND);
  return waiting && !find;
}

export function houseReceipt(actor, result, food = actor.meals) {
  const { ticket, picks, game } = actor;
  const away = !game.body.hasSack && !atHome(game.body.sack);
  const protectedId = result === "caught" ? picks.find((f) => small(f.itemId))?.id : undefined;
  const extracted = result === "home" && away ? [] : picks;
  const slip = reward(ticket, { id: "house", seed: ticket.seed, food, result, extracted, protectedId },
    (f) => f.owner === actor.id);
  const trace = actor.trace.finish();
  return slip && validTrace({ id: "house", trace }) ? { ...slip, trace } : slip;
}
