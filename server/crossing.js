// Optional integration with the DOM-free Adventures v1 simulation. A solo
// browser needs none of this server code. A standalone relay offers the House.
import { existsSync } from "node:fs";
import { THIEF } from "../src/layout.js";
import { crossingView } from "../src/hearth/crossing-view.js";
import { STEP } from "../src/hearth/wire.js";
import { reward } from "../src/hearth/ledger.js";

const shared = new Set(["noise", "shortcut", "loot", "release", "seam"]);

export async function loadAdventures(root = new URL("../src/adventures/", import.meta.url)) {
  const entry = new URL("index.js", root);
  if (!existsSync(entry)) return null;
  const { createAdventure } = await import(entry.href);
  const { makeHollow } = await import(new URL("hollow.js", root).href);
  return (run) => crossing(run, createAdventure, makeHollow);
}

// Only one Hollow walks the connected shadow graph. Its existing logic keeps
// the attack, distraction and obstacle rules. Give it the nearest reachable
// body and keep that target while it commits to the mark on the floor.
function oneHollow(makeHollow, actors, first) {
  // The foundry can now be cold at departure. The graph is built from
  // its current floor immediately, before the Hollow takes a single step.
  let chosen = first, keep;
  const view = {
    get player() { return chosen.game.player; },
    get space() { return chosen.game.space; },
    get tick() { return chosen.game.tick; },
    get changed() { return chosen.game.changed; },
    get level() { return chosen.game.level; },
    open: (name) => chosen.game.open(name),
    until: (name) => chosen.game.until(name),
    sound(...args) {
      for (const actor of actors.values()) if (!actor.done) actor.game.sound(...args);
    },
    strike() { chosen.game.strike(); },
  };
  const hollow = makeHollow(view), { ways, head } = hollow;
  function hear(event) {
    // Each original sound has already crossed the control bus once.
    if (event.type !== "other") hollow.hear(event);
  }
  const distance = (actor) => {
    const p = actor.game.player;
    const at = p.grounded && !p.climbing && ways.closest(p);
    return at ? ways.advance(head, at) : Infinity;
  };
  function step() {
    const active = [...actors.values()].filter((a) => !a.done);
    if (!active.length) return;
    const next = active.reduce((a, b) => distance(a) <= distance(b) ? a : b);
    chosen = hollow.strike && active.includes(keep) ? keep : next;
    hollow.update();
    keep = hollow.strike ? chosen : null;
    // The camera of a caught thief stays in the room during the fade. A
    // warning which just resolved must disappear on that page as well.
    for (const actor of actors.values()) {
      const g = actor.game, d = distance(actor);
      Object.assign(g.threat, hollow, { hear, update() {}, connected: Number.isFinite(d),
        near: hollow.active ? d : Infinity });
      if (actor !== chosen && !actor.done) {
        const fear = Number.isFinite(d) ? 0.18 + 0.82 * Math.max(0, 1 - d / 1.65) : 0;
        g.player.fear += (fear - g.player.fear) * (1 - Math.exp(-STEP * (fear > g.player.fear ? 12 : 1.5)));
      }
    }
  }
  return {
    join(g) { Object.assign(g.threat, hollow, { hear, update() {} }); },
    step,
  };
}

// One piece of bread may be carried, put down, thrown or left in a loose sack.
// Food has no trade event in v1. Share its presence directly between the two
// authoritative games. The recovered memory remains a personal impression.
function food(g, peer) {
  if (!peer) return;
  for (let i = 0; i < g.items.length; i++) {
    const it = g.items[i];
    if (!it.feeds || it.away) continue;
    const other = peer.items[i];
    const inUse = it.bagged || it.flying || it.inHand ||
      (g.player.act?.item === it && g.player.act.kind !== "full");
    if (inUse) other.away = true;
    else if (other.away) Object.assign(other, { x: it.x, y: it.y, z: it.z, away: false });
  }
}

function crossing(run, createAdventure, makeHollow) {
  const actors = new Map(), claims = new Map(), changes = [];
  let hollow;
  function event(e) {
    if (!shared.has(e.type) || e.seed !== run.seed || e.destination !== run.id) return;
    if (e.type === "loot") claims.set(e.id, e.actorId);
    if (e.type === "release" && claims.get(e.id) === e.actorId) claims.delete(e.id);
    // Preserve the simulation's tick ordering and pass each typed event once.
    for (const actor of actors.values()) if (actor.id !== e.actorId && !actor.done) actor.sim.receive(e);
    changes.push(e);
  }

  function enter(ticket) {
    const partner = actors.values().next().value;
    const world = partner?.sim.snapshot();
    const sim = createAdventure({ ...ticket, world, onEvent: event });
    const actor = { id: ticket.actorId, ticket, game: sim.game, sim, done: null };
    // The solo origin is the centre of a two-person arch. If it is still
    // occupied, keep both sets of hands and both sight lines separate.
    if (partner) {
      const { player: p, space } = sim.game, peer = partner.game.player;
      if (Math.hypot(p.x - peer.x, p.z - peer.z) < .12) {
        const x = p.x + (peer.x > p.x ? -1 : 1) * 3 * THIEF.radius;
        if (!space.hit(x, p.y, p.z, THIEF.height, THIEF.radius) &&
            Math.abs(space.ground(x, p.y + .004, p.z, THIEF.radius) - p.y) < .001) p.x = x;
      }
    }
    if (run.id === "attic") {
      hollow ??= oneHollow(makeHollow, actors, actor);
      hollow.join(sim.game);
    }
    if (partner) food(partner.game, sim.game);
    actors.set(actor.id, actor);
    return actor;
  }

  function update(inputs, finish, tell) {
    for (const actor of actors.values()) {
      const peer = actors.get(actor.id === "a" ? "b" : "a");
      actor.sim.update(STEP, inputs[actor.id]);
      // Only the chosen piece travels, never the player's pointer position.
      const { player, items, keep } = actor.game, slot = inputs[actor.id].over;
      keep.over = player.purse.looking && !player.act && player.bag.includes(items[slot]) ? slot : -1;
      food(actor.game, peer?.game);
      if (actor.game.mode !== "play") actor.done ??= actor.sim.outcome;
    }
    if (hollow) hollow.step();
    for (const actor of actors.values()) {
      if (actor.game.mode !== "play") actor.done ??= actor.sim.outcome;
      for (const e of actor.game.events) tell(actor.id, { ...e, from: actor.id });
      if (actor.sim.returned) finish(actor.id, actor.done.result);
    }
    for (const e of changes) for (const id of actors.keys()) if (id !== e.actorId) tell(id, { type: "world", event: e });
    changes.length = 0;
  }

  function leave(id) {
    const actor = actors.get(id);
    if (!actor.done) actor.sim.leave();
    const outcome = actor.done ?? actor.sim.outcome;
    const receipt = reward(actor.ticket, outcome, (f) => claims.get(f.id) === id);
    actors.delete(id);
    actor.sim.dispose();
    // Carry a successful find out, otherwise release it for the survivor.
    for (const other of actors.values()) {
      for (const item of actor.game.items) {
        if (item.feeds && outcome.result !== "home") {
          const slot = other.game.items.find((i) => i.id === item.id);
          if (slot.away) slot.away = false;
        }
        if (!item.trade || claims.get(item.id) !== id || outcome.extracted.some((x) => x.id === item.id)) continue;
        const [x, y, z] = item.at;
        event({ type: "release", destination: run.id, seed: run.seed, tick: other.game.tick,
          actorId: id, id: item.id, itemId: item.cargo, quantity: 1, at: { x, y, z } });
      }
    }
    return receipt;
  }

  function frame() {
    return { bodies: [...actors.values()].map(({ id, game }) => ({ id, view: crossingView(game) })) };
  }
  return {
    actors, enter, update, leave, frame,
    // The native metal contact publishes noise, reaches both traces and
    // enters the one shared Hollow through its existing listener.
    hear(actor, at, loud) { actor.game.sound("bounce", at, loud, "metal", "thimble"); },
    joinData: (s) => ({ world: s.actor.sim.snapshot() }),
    dispose() { for (const actor of actors.values()) actor.sim.dispose(); actors.clear(); },
  };
}
