// The relay runs the same checked-in Blood WebAssembly as the page. Clients
// submit controls only. Claims, locations, threats and receipts are outputs.
import { createGame } from "../src/rules.js";
import { FINDS } from "../src/hearth/catalog.js";
import { arrive, releaseBody, stepPair } from "../src/hearth/pair.js";
import { atHome, houseFinds, houseReceipt, stepThief, traveller } from "../src/hearth/house-run.js";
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
    const actor = traveller(ticket, game);
    actor.candleOut = candleOut;
    arrive(actors.values().next().value?.game, game);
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

  function leave(id, result) {
    const actor = actors.get(id);
    const receipt = houseReceipt(actor, result);
    actors.delete(id);
    for (const other of actors.values()) {
      other.help = 0;
      releaseBody(other.game, actor.game);
    }
    if (result !== "home") {
      // Re-open abandoned finds. A false bottom actually consumes its piece.
      let safe = receipt.goods[0];
      for (const item of actor.picks) {
        if (item.itemId === safe) safe = null;
        else item.owner = null;
      }
    }
    return receipt;
  }

  function frame(seat) {
    const bodies = [];
    for (const { id, game } of actors.values()) bodies.push({ id, patch: patch(seat.baselines, id, game) });
    // The order in the lining matters for the false bottom.
    const cargo = seat.actor.picks.map((item) => finds.indexOf(item));
    const laid = [];
    finds.forEach(({ version, x, y, z, turn }, i) => {
      if (version) laid.push([i, version, x, y, z, turn]);
    });
    return { bodies, claims: finds.map((item) => item.owner), cargo, laid: laid.length ? laid : undefined,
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
