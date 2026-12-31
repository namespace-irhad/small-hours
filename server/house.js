// The relay runs the same checked-in Blood WebAssembly as the page. Clients
// submit controls only. Claims, locations, threats and receipts are outputs.
import { createGame } from "../src/rules.js";
import { FINDS } from "../src/hearth/catalog.js";
import { arrive, releaseBody, stepPair } from "../src/hearth/pair.js";
import { atHome, contact, houseFinds, houseReceipt, stepThief, traveller } from "../src/hearth/house-run.js";
import { areaAt, spill } from "../src/hearth/scatter.js";
import { encoder } from "../src/hearth/state.js";
import { STEP } from "../src/hearth/wire.js";

const audible = new Set(["step", "gasp", "sack", "take", "stow", "rummage", "land", "climb", "bounce", "knock",
  "clink", "rattle", "ring", "break", "roll", "rub", "tick", "shatter"]);

// Each observer needs their own baseline. A new socket, skipped frame or
// missing body must never advance an encoder for a packet that wasn't sent.
function patch(baselines, id, game) {
  if (!baselines.has(id)) baselines.set(id, encoder());
  const delta = baselines.get(id)(game.bytes());
  return Buffer.from(delta.buffer, delta.byteOffset, delta.byteLength).toString("base64");
}

export function houseNight(run) {
  const finds = houseFinds(run.seed);
  const actors = new Map();
  let candleOut = false;
  function enter(ticket) {
    const game = createGame(ticket.seed, ticket.change);
    arrive(actors.values().next().value?.game, game);
    const actor = traveller(ticket, game);
    actor.candleOut = candleOut;
    actors.set(actor.id, actor);
    return actor;
  }

  function update(inputs, finish, tell) {
    // Stable priority for simultaneous reaches, including after a reconnect.
    const a = actors.get("a"), b = actors.get("b");
    if (a && b) stepPair(a, b, finds, STEP, inputs.a, inputs.b);
    else {
      const single = a ?? b;
      stepThief(single, finds, STEP, inputs[single.id]);
    }
    if (!candleOut && (a?.game.night.grabs || b?.game.night.grabs)) {
      candleOut = true;
      for (const actor of actors.values()) actor.candleOut = true;
    }
    for (const actor of actors.values()) {
      if (actor.message) tell(actor.id, actor.message), actor.message = "";
      for (const { id, game: { player } } of actors.values()) {
        for (const event of actor.game.events) {
          if (id !== actor.id && event.laid && Math.hypot(event.x - player.x, event.y - player.y, event.z - player.z) < .72) {
            tell(id, "Set down nearby · " + FINDS[event.laid].title);
          }
          if (id === actor.id || audible.has(event.type)) tell(id, { ...event, from: actor.id });
        }
      }
    }
    // The wick brings the pair back when both are sheltered. At daybreak a
    // thief indoors may be safe while the one in a room is lost to the light.
    const back = [...actors.values()].some(({ game }) => game.night.how === "slept" && game.night.clock < 600);
    const results = [];
    for (const actor of actors.values()) {
      const { game: g } = actor;
      if (g.mode === "over" || (back && !g.night.how && atHome(g.player))) {
        const result = g.night.how === "caught" ? "caught" : g.night.how === "light" ? "dawn" : "home";
        results.push([actor.id, result]);
      }
    }
    for (const [id, result] of results) finish(id, result);
  }

  function leave(id, result, tell) {
    const actor = actors.get(id);
    const receipt = houseReceipt(actor, result);
    actors.delete(id);
    for (const other of actors.values()) {
      other.help = 0;
      releaseBody(other.game, actor.game);
    }
    if (result !== "home" && actors.size && actor.picks.length) {
      const loose = spill(actor, finds, receipt.goods[0]);
      // A noisy spoon is a reason to go back, and a reason to wait a
      // moment before doing so. One fall, one sound at the fallen metal.
      const loudest = loose.sort((a, b) => contact(b) - contact(a))[0];
      if (loudest) for (const other of actors.values()) {
        const { x, y, z, itemId } = loudest, loud = contact(loudest);
        other.game.monster.hear(loud, loudest);
        tell?.(other.id, { type: loud > .05 ? "clink" : "stow", x, y, z, loud, weight: FINDS[itemId].grams / 100 });
        tell?.(other.id, "A lining tore in the " + areaAt(loudest) + ".");
      }
    }
    return receipt;
  }

  function frame(seat) {
    const bodies = [];
    let otherPocket;
    for (const { id, game, picks } of actors.values()) {
      bodies.push({ id, patch: patch(seat.baselines, id, game) });
      // The outside row of stitches is visible only while the bag is open.
      if (id !== seat.id && game.keep.open > 0 && picks.length) otherPocket = picks.map(f => finds.indexOf(f));
    }
    // The order in the lining matters for the false bottom.
    const cargo = seat.actor.picks.map((item) => finds.indexOf(item));
    const laid = [];
    finds.forEach(({ version, x, y, z, turn, padded, rest }, i) => {
      if (version) laid.push([i, version, x, y, z, turn, padded ? 1 : 0, rest]);
    });
    return { bodies, claims: finds.map((item) => item.owner), cargo, otherPocket, laid: laid.length ? laid : undefined,
      help: seat.actor.help || undefined, candleOut: candleOut || undefined };
  }

  return {
    actors, enter, update, leave, frame,
    hear(_actor, at, loud) {
      for (const { game } of actors.values()) game.monster.hear(loud, at);
    },
    dispose() { actors.clear(); },
  };
}
