// The renderer, browser storage and the network all live outside this module.
// Hold one of these per journey. Walking the house still uses its original
// Blood rules. Each away location has its own footing and its own danger.
import { standingSea } from "./places/sea.js";
import { noonFoundry } from "./places/foundry.js";
import { DAWN, RATE, STEP, clamp, finite, flat, here, pt } from "./measure.js";
import { makeSpace } from "./space.js";
import { traveller, walk } from "./walk.js";
import {
  cancelAct, dropSack, entry, equipmentIds, handleSack, liftSack, makeItems, memoryIds,
  nearby, reachFor, toss, tradeIds, tucked, unpack, within,
} from "./sack.js";
import { exchange } from "./exchange.js";
import { makeTrace } from "./trace.js";
import { liftWeight, makeHollow, PIN } from "./hollow.js";
import { throwing } from "./flight.js";

export const destinations = Object.freeze([
  { id: "house", title: "The House", description: "One sleeps beside the fire. The other carries a lantern." },
  { id: "cellar", title: "The Standing Sea", description: "The tide stands upright. Something walks in your prints." },
  { id: "attic", title: "The Noon Foundry", description: "They cast daylight here. Keep the shadows apart." },
].map(Object.freeze));

const select = (list, known) => known.filter((id) => Array.isArray(list) && list.includes(id));
const count = (v) => Number.isSafeInteger(v) && v >= 0 ? v : 0;
const clone = (a) => JSON.parse(JSON.stringify(a));
const noop = () => {};

function trip(id, seed, previous, progression) {
  const state = { v: 1, nights: count(previous?.nights), food: count(previous?.food), clues: select(previous?.clues, memoryIds) };
  const frozen = Object.freeze({
    storyRevision: count(progression?.storyRevision),
    clues: Object.freeze(select(progression?.clues ?? state.clues, memoryIds)),
    soldIds: Object.freeze(select(progression?.soldIds, tradeIds)),
    equippedIds: Object.freeze(select(progression?.equippedIds, equipmentIds)),
  });
  const sea = id === "cellar";
  const level = sea ? standingSea(seed, frozen.clues) : noonFoundry(seed, frozen.clues);
  const game = {
    ...traveller(level.start), id, seed, level, space: makeSpace(level), progression: frozen, gear: new Set(frozen.equippedIds),
    mode: "play", since: 0, tick: 0, clink: 0, items: makeItems(level, frozen.clues), near: null,
    keep: { open: 0 }, night: { clock: 0, day: 0 }, events: [], crumb: { name: "crumb", weight: 0.02, flying: false },
    changed: !!level.cooled, changedAt: level.cooled ? 0 : -1, slipped: false, immune: 0, pinned: 0, intent: null,
  };
  game.player.pitch = level.pitch;
  game.footing = game.space.footing;
  game.thrower = throwing(game);
  game.player.motionLoad = game.gear.size * 0.03;
  game.threat = sea ? makeTrace(game) : makeHollow(game);
  game.sound = (type, at, loud, surface, name) => {
    const e = { type, ...here(at), loud, surface: surface ?? game.space.surface(at), name };
    game.events.push(e);
    game.threat.hear(e);
    if (type === "bounce" || type === "sack" || (type === "roll" && loud > .075) ||
        ((type === "land" || type === "step") && loud >= 0.22))
      game.publish("noise", { ...here(at), loud: clamp(loud), surface: e.surface });
  };
  return { game, state };
}

function intent(g) {
  const p = g.player;
  g.near = null;
  if (p.climbing || !p.grounded || p.act || p.purse.looking) return null;
  if (g.pinned > 0) return { action: "drop" };
  if (!g.body.hasSack && within(g, g.body.sack, 0.16, 0.04, false)) return { action: "lift" };
  // At the sill an item can be lying right between his shoes. Looking
  // down at it means pick it up. Looking into the passage means go home.
  const under = nearby(g);
  if (under && p.pitch < -.59) {
    g.near = under;
    return { action: "take", item: under };
  }
  for (const e of g.level.exits) {
    if (flat(e, p) <= e.width * 0.5 && Math.abs(p.y - e.y) < 0.072) return { action: "return", name: e.name };
  }
  g.near = under;
  if (g.near) return { action: "take", item: g.near };
  for (const c of g.level.controls) {
    if (c.action === "tie" && g.level.shortcut.active) continue;
    if (within(g, c, c.range, 0)) return c;
  }
  return null;
}

function respond(g, input, finish) {
  const p = g.player, b = g.body;
  if (g.pinned) {
    if ((input.drop || input.hold) && b.hasSack && !g.slipped) {
      if (input.drop || ++g.tug >= 0.25 * RATE) {
        if (dropSack(g)) {
          g.pinned = 0;
          g.slipped = true;
          g.immune = 3 * RATE;
          p.stunned = 0.21;
        }
      }
    } else g.tug = 0;
    return;
  }
  if (input.drop && !p.act) { dropSack(g); return; }
  if (!p.grounded || p.climbing || p.act) return;
  if (p.purse.looking) {
    if (input.take && g.keep.open > 0.68) unpack(g, input.over);
    return;
  }
  const target = g.intent;
  if (input.take && target && !(p.speed > 0.1 && input.run)) {
    switch (target.action) {
      case "return": finish(b.hasSack && p.bag.length ? "home" : "retreat"); break;
      case "take": reachFor(g, target.item); break;
      case "lift": liftSack(g); break;
      case "tie":
        if (g.gear.has("spool")) g.publish("shortcut", { name: target.name });
        else g.sound("refuse", target, 0.064);
        break;
      default:
        g.publish("seam", { name: target.name, closed: false });
        g.holding = target.name;
    }
  } else if (input.toss) toss(g);
  if (!input.hold || !target || target.name !== g.holding) g.holding = null;
  if (g.holding && g.until(g.holding) - g.tick <= 2 * RATE)
    g.publish("seam", { name: target.name, closed: false });
}

export function createAdventure({ id, seed = 1, state: prior, progression, actorId, world, onEvent = noop } = {}) {
  if (!destinations.some((d) => d.id === id)) throw new RangeError("Unknown destination");
  seed = finite(seed, 1) >>> 0;
  if (id === "house") return { id, seed, game: null, level: null, outcome: null, state: clone(prior ?? {}),
    receive: () => false, snapshot: () => null, update: noop, dispose: noop, leave: noop };

  const { game: g, state } = trip(id, seed, prior, progression), p = g.player;
  let outcome = null, ended = false, rest = 0, heldAt;
  const shared = exchange(g, actorId, onEvent, world), incoming = [];
  // Display the frozen layout and any cuts from the reconnect baseline
  // before the first step. A shared Hollow can be joined by either actor.
  if (id === "attic") g.threat.ways.change(g.changed, g.open("iris"), g.open("wick"));
  const wish = { x: 0, z: 0, yaw: 0, pitch: g.level.pitch, take: false, drop: false, toss: false };

  function finish(result) {
    if (outcome || ended) return;
    cancelAct(g);
    const bag = result === "home" && g.body.hasSack ? p.bag : [];
    const food = bag.reduce((n, i) => n + i.feeds, 0);
    const clues = bag.filter((i) => i.memory).map((i) => i.cargo);
    const protectedItem = result === "caught" && tucked(g, shared.owns);
    const extracted = protectedItem ? [entry(protectedItem)] : bag.filter((i) => i.trade && shared.owns(i)).map(entry);
    state.nights++;
    state.food += food;
    state.clues = select([...state.clues, ...clues], memoryIds);
    g.mode = result === "caught" ? "caught" : result === "dawn" ? "day" : "home";
    g.since = 0;
    p.purse.looking = false;
    g.keep.open = 0;
    g.sound(g.mode, p, 0.19);
    outcome = { id, seed, result, food, loot: bag.map((i) => i.cargo), clues, state: clone(state),
      extracted, protectedId: protectedItem?.id ?? null };
    g.publish("outcome", { outcome: clone(outcome) });
  }

  g.strike = () => {
    if (g.immune || g.pinned || outcome) return;
    g.sound("strike", p, 0.74);
    if (g.slipped || !g.body.hasSack) return finish("caught");
    cancelAct(g);
    p.fear = 1;
    if (id === "cellar") {
      if (!dropSack(g)) return finish("caught");
      g.slipped = true;
      g.immune = Math.round(2.7 * RATE);
      p.stunned = 0.31;
    } else {
      g.pinned = PIN;
      g.tug = 0;
      heldAt = here(p);
    }
  };

  function advance() {
    if (ended) return;
    g.since += STEP;
    if (outcome) return;
    g.tick++;
    g.night.clock = g.tick * STEP;
    g.night.day = clamp((g.tick - DAWN + 45 * RATE) / (45 * RATE));
    if (g.tick >= DAWN) return finish("dawn");
    if (g.immune > 0) g.immune--;
    if (g.pinned && --g.pinned === 0) return finish("caught");
    handleSack(g, wish);
    walk(g, wish);
    if (g.level.shortcut.pending) g.space.payOut(p);
    g.intent = intent(g);
    respond(g, wish, finish);
    if (outcome) return;
    // The shutter is an instrument in the room. Hear it even if the other
    // thief is currently the one drawing the Hollow's attention.
    if (id === "attic") for (const c of g.level.controls) {
      if (c.action !== "tie" && g.until(c.name) - g.tick === RATE) g.sound("ratchet", c, .21, "metal");
    }
    g.threat.update();
  }

  // Keep input edges until a complete physics step exists. A low frame rate
  // cannot repeat a theft, a switch or a throw.
  function update(dt, input = {}) {
    if (ended || !(dt > 0) || !Number.isFinite(dt)) return;
    g.events.length = 0;
    if (incoming.length) {
      g.events.push(...incoming);
      incoming.length = 0;
    }
    wish.x = clamp(finite(input.x), -1, 1);
    wish.z = clamp(finite(input.z), -1, 1);
    wish.yaw = finite(input.yaw, wish.yaw);
    wish.pitch = clamp(finite(input.pitch, wish.pitch), -1.45, 1.45);
    wish.over = Number.isInteger(input.over) ? input.over : -1;
    wish.run = !!input.run;
    wish.low = !!input.low;
    wish.hold = !!input.hold;
    wish.look = !!input.look;
    wish.take ||= !!input.take;
    wish.drop ||= !!input.drop;
    wish.toss ||= !!input.toss;
    rest += Math.min(601, dt) * RATE;
    const ticks = Math.floor(rest + 1e-8);
    rest -= ticks;
    for (let i = 0; i < ticks; i++) {
      advance();
      wish.take = wish.drop = wish.toss = false;
    }
  }

  const run = {
    id, seed, actorId: shared.actorId, game: g, level: g.level, update,
    get state() { return clone(state); },
    get outcome() { return outcome && clone(outcome); },
    get returned() { return !!outcome && g.since >= (g.mode === "caught" ? 2.35 : 1.58); },
    snapshot: shared.snapshot,
    receive(event) {
      if (ended || outcome) return false;
      // Peer sounds affect danger immediately. Keep an audible copy until
      // the next frame, even if the packet arrived between two updates.
      const start = g.events.length;
      const changed = shared.receive(event);
      if (changed && heldAt && g.pinned && event.type === "seam" && !event.closed && liftWeight(g,heldAt))
        g.intent = intent(g);
      for (let i = start; i < g.events.length && incoming.length < 32; i++) incoming.push(g.events[i]);
      g.events.length = start;
      return changed;
    },
    leave: () => finish("retreat"),
    dispose() { ended = true; },
  };
  g.intent = intent(g);
  g.publish("start");
  return run;
}
