// Node-side arbitration for the original one-thief rules. Evaluate one Blood
// tick for each body from the SAME world time. Commit one clock and one next
// state per giant. A second body must never double the length of a step.
import { FOOD } from "../layout.js";
import { fields, joinTrails, markCount } from "./state.js";
import { atHome, stepThief } from "./house-run.js";
import { helpPush, lowerTogether, togetherUnder } from "./glass.js";

const time = fields("fire crack cover rest clock crackIn hissed night.clock night.day night.fuel");
const pantry = fields("stash stashed night.orders night.safe night.haul night.lost night.trips night.eaten night.wrapped night.last night.bite");
const fire = fields("monster tale.seed");
const listener = fields("monster");
const lamp = fields("walker night.visit night.inward");
const items = fields("items");
const individual = FOOD.map((_, i) => fields("items." + i));
const trace = fields("trail keep.missed");
const goods = {
  sausages: fields("goods.knots goods.down goods.taut"),
  pie: fields("goods.lid goods.lidOff"),
  egg: fields("goods.mess goods.broken"),
};
const shared = fields("night.seen night.broke night.spotted night.escaped");

export function arrive(existing, fresh) {
  if (!existing) return;
  for (const transfer of [time, pantry, fire, lamp, items, trace, shared, ...Object.values(goods)]) transfer(existing, fresh);
  fresh.player.x = 0.84;
}

// Locks start when the hand reaches, not at the end of the taking animation.
// The abandoned sack still owns its contents until recovered or disconnected.
export function reserved(g) {
  const p = g.player, act = p.act, held = new Set();
  for (const item of p.bag) held.add(g.items.indexOf(item));
  if (p.carrying) held.add(g.items.indexOf(p.carrying));
  if (act && act.kind !== "full" && act.food < g.items.length) held.add(act.food);
  for (let i = 0; i < g.body.leftIn; i++) held.add(g.body.left[i].value);
  for (const slot of g.keep.belt) if ((slot.value | 0) >= 0) held.add(slot.value);
  if (g.keep.lit) held.add(FOOD.findIndex((f) => f.name === "match"));
  return held;
}

function withdraw(m) {
  m.grabbed = false;
  m.arm.phase = "return";
  m.arm.t = 0;
  const { x, y, z } = m.hands[m.arm.side ? "right" : "left"];
  Object.assign(m.arm.from, { x, y, z });
}

// A thief who has left the room cannot keep the other under a giant's
// hand. Release the spent grab and any objects still held in that body.
// Deposits, spent matches and broken goods stay part of this night's world.
export function releaseBody(g, departed, locks = reserved(departed)) {
  const w = g.walker, m = g.monster;
  if (g.mode !== "caught" && m.grabbed) withdraw(m);
  if (g.mode !== "caught" && w.grabbed) {
    w.grabbed = w.locked = w.felt = false;
    w.grip = w.since = w.held = 0;
    w.act = "none";
    w.mood = "missed";
  }
  const mine = reserved(g);
  for (const i of locks) {
    const item = g.items[i];
    if (!item || item.home || mine.has(i) || item.name === "match" && departed.keep.lit) continue;
    const [x, y, z] = item.at;
    Object.assign(item, { x, y, z, vx: 0, vy: 0, vz: 0, bagged: false, inHand: false, held: false, asleep: true });
  }
}

function hideOwned(g, locks) {
  for (const i of locks) {
    const piece = g.items[i];
    piece.bagged = true;
    piece.held = piece.home = piece.inHand = false;
  }
}

const noise = new Set(["step", "gasp", "sack", "take", "stow", "rummage", "land", "climb", "bounce", "knock", "clink", "rattle", "ring", "break", "roll", "rub", "tick", "shatter"]);
const same = (a, b) => a.type === b.type && a.x === b.x && a.y === b.y && a.z === b.z && a.loud === b.loud;

// Blood has already heard this thief's own sounds. Supply only the other
// thief's additional sounds, once, through the exported listener.
function overhear(g, other) {
  for (const e of other.events) {
    if (noise.has(e.type) && e.loud > 0 && !g.events.some((own) => same(own, e))) g.monster.hear(e.loud, e);
  }
}

function byFire(g) {
  const m = g.monster;
  return (m.grabbed ? 100 : 0) + (m.state === "reach" ? 20 : 0) + (m.sees ? 10 : 0) +
    m.notice + m.arousal + m.wake + (m.hasHeard ? 0.1 : 0);
}
function byLamp(g) {
  const w = g.walker;
  return (w.grabbed ? 100 : 0) + (g.keep.blind > 0 ? 50 : 0) + (w.locked ? 20 : 0) +
    (w.sees ? 10 : 0) + w.notice + w.alert + w.unease + (w.hasHeard ? 0.1 : 0);
}

function giants(a, b) {
  const fireB = byFire(b) > byFire(a), lampB = byLamp(b) > byLamp(a);
  overhear(a, b);
  overhear(b, a);
  a.monster.wary = b.monster.wary = Math.max(a.monster.wary, b.monster.wary);
  a.walker.wary = b.walker.wary = Math.max(a.walker.wary, b.walker.wary);
  fireB ? fire(b, a) : fire(a, b);
  lampB ? lamp(b, a) : lamp(a, b);
  for (const name of ["seen", "broke"]) a.night[name] = Math.max(a.night[name], b.night[name]);
  a.night.spotted ||= b.night.spotted;
  a.night.escaped ||= b.night.escaped;
  shared(a, b);
}

function reconcileFood(a, b, locks) {
  for (const i of reserved(b)) locks.add(i);
  // The other carrier's movement wins over the now-inert local copy.
  for (const i of locks) individual[i](b, a);
  items(a, b);
  for (const [name, apply] of Object.entries(goods)) {
    if (locks.has(FOOD.findIndex((f) => f.name === name))) apply(b, a);
    else apply(a, b);
  }
  if (a.night.how === "caught" || b.night.how === "caught") return;
  if (b.night.trips > a.night.trips) pantry(b, a);
  else pantry(a, b);
}

// One fist can close at a time. Only the captive goes through be_held.
// Keep the other player's whole tick, including a reach, a deposit and the
// other giant's senses. A competing hand must miss or withdraw until the
// captive has been lowered. Never commit the occupied hand from this copy.
function occupied({ monster: m, walker: w }) {
  if (m.grabbed || m.phase === "strike" || m.phase === "grope" || m.phase === "pat") withdraw(m);
  w.grabbed = false;
  if (w.act === "reach") w.felt = true;
}

function freeStep(a, second, finds, dt, right, taken) {
  const b = second.game;
  hideOwned(b, taken);
  occupied(b);
  stepThief(second, finds, dt, right, false);
  for (const i of taken) individual[i](a, b);
  for (const transfer of [items, trace, shared, ...Object.values(goods)]) transfer(b, a);
  if (!a.night.how) pantry(b, a);
  // The captive's tick below tends the fire and advances the shared seed.
  if (!a.monster.grabbed) listener(b, a);
  if (!a.walker.grabbed) lamp(b, a);
}

function inHand(first, second, finds, dt, left, right) {
  const a = first.game, b = second.game;
  const taken = reserved(a);
  freeStep(a, second, finds, dt, right, taken);
  // A first grab returns loose goods to the kitchen. Guard even a reach
  // which began on this tick. A final grab resets that thief's bag and
  // jumps to morning, so retain the survivor's time and release the old bag.
  const locks = reserved(b);
  hideOwned(a, locks);
  stepThief(first, finds, dt, left, false);
  for (const i of locks) individual[i](b, a);
  if (a.night.how) time(b, a);
  else time(a, b);
  for (const transfer of [fire, lamp, items, trace, shared]) transfer(a, b);
  if (a.mode === "over") releaseBody(b, a, taken);
  lowerTogether(a, b);
}

export function stepPair(first, second, finds, dt, left, right) {
  const a = first.game, b = second.game;
  first.help = second.help = 0;
  if (b.mode === "caught" && a.mode !== "caught") return stepPair(second, first, finds, dt, right, left);
  if (a.mode === "caught") return inHand(first, second, finds, dt, left, right);
  const under = a.mode === "jar" && b.mode === "jar";
  if (under) [left, right] = togetherUnder(first, second, left, right);
  else if (a.mode === "jar") left = helpPush(second, first, right, left);
  else if (b.mode === "jar") right = helpPush(first, second, left, right);
  const together = atHome(a.player) && atHome(b.player);
  const marks = markCount(a), ours = reserved(a), theirs = reserved(b);
  hideOwned(a, theirs);
  stepThief(first, finds, dt, left, together);
  for (const i of theirs) individual[i](b, a);
  // Honour the second thief's button edge even on the tick of contact.
  if (a.mode === "caught") occupied(b);
  for (const i of reserved(a)) ours.add(i);

  // Serialize deposits. If both come home together, the second sees the first
  // order stitched up and cannot be paid again for the same food.
  if (a.night.trips > b.night.trips) {
    pantry(a, b);
    for (const i of ours) if (a.items[i].home) individual[i](a, b), ours.delete(i);
  }
  hideOwned(b, ours);
  stepThief(second, finds, dt, right, together && a.mode !== "caught");
  reconcileFood(a, b, theirs);
  giants(a, b);
  if (under) {
    // One contact with the rim, one break. Both listeners hear the original.
    for (let i = b.events.length - 1; i >= 0; --i) {
      if (b.events[i].type === "clink" || b.events[i].type === "shatter") b.events.splice(i, 1);
    }
  }
  joinTrails(a, b, marks);
  time(a, b);
}
