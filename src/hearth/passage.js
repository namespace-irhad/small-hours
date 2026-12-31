// Optional client handoff. Adventures installs its browser bridge after the
// house has loaded. The regular build must stay free of missing-file imports.
import { good, route } from "./catalog.js";
import { reward } from "./ledger.js";

export function passage(state) {
  let open = null;

  function routes() {
    const b = state.adventures;
    if (!b?.enter || !b.leave) return ["house"];
    b.standalone = false;
    return [...new Set(["house", ...b.destinations.map(({ id }) => id).filter(route)])];
  }

  function enter(ticket, report, drive, world, observe) {
    const bridge = state.adventures;
    if (open || !bridge || ticket.id === "house") return null;
    const picks = [];
    const owns = (x) => picks.some((f) => f.id === x.id && f.itemId === x.itemId);
    const trip = { ticket, picks };
    open = trip;
    // The callback stays attached to this one ticket through the fade. A
    // departure with the same seed cannot inherit its predecessor's events.
    function onEvent(e) {
      if (trip !== open || e.actorId !== ticket.actorId || e.destination !== ticket.id || e.seed !== ticket.seed) return;
      if (e.type === "return") {
        open = null;
        if (!drive) report(reward(ticket, e.outcome, owns));
        return;
      }
      if (drive || !good(e.itemId) || e.quantity !== 1 || typeof e.id !== "string") return;
      const i = picks.findIndex((f) => f.id === e.id);
      if (e.type === "loot" && i < 0) picks.push({ id: e.id, itemId: e.itemId, quantity: 1 });
      if (e.type === "release" && i >= 0) picks.splice(i, 1);
    }
    const { id, seed, progression, actorId } = ticket;
    // A wound thread needs the solo traveller's footsteps. When observing
    // that trip, pass the same inputs through the normal local update once.
    // An online driver remains entirely server-owned.
    trip.observing = !drive && !!observe;
    const move = trip.observing ? ({ run, dt, input, paused }) => {
      if (!paused) {
        run.update(dt, input);
        observe(run.game, dt);
      }
    } : drive;
    trip.run = bridge.enter({ id, seed, progression, actorId, world, drive: move, onEvent });
    if (!trip.run) open = null;
    return open;
  }

  function leave(forget = false) {
    if (!open) return;
    if (forget) open = null;
    else if (open.observing) open.run.leave();
    state.adventures.leave();
  }

  return { routes, enter, leave };
}
