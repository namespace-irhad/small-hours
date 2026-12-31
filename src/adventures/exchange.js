// JSON in, JSON out. No transport, player profiles or wallet here. A host can
// pass the shared controls and claims to a reconnecting player. Only an actor
// who actually owns a pickup may bank it. No network message grants a result.
import { RATE, clamp, finite, here, span } from "./measure.js";
import { carry, entry, loseClaim } from "./sack.js";

const validActor = (a) => typeof a === "string" && /^[a-zA-Z0-9_.:-]{1,96}$/.test(a);
const validTick = (t) => Number.isSafeInteger(t) && t >= 0 && t <= 600 * RATE;
const first = (a, b) => a.tick < b.tick || (a.tick === b.tick && a.actorId < b.actorId);

export function exchange(g, actorId, onEvent, world) {
  actorId = validActor(actorId) ? actorId : "solo";
  const owns = new Map(), controls = new Map();
  const base = () => ({ destination: g.id, seed: g.seed, tick: g.tick });
  const event = (type, data) => ({ ...base(), type, id: g.id, actorId, ...data });
  const agrees = (e) => !!e && e.destination === g.id && e.seed === g.seed && validTick(e.tick);
  const cargo = new Map(g.items.filter((it) => it.trade).map((it) => [it.id, it]));
  const levers = new Set(g.level.controls.filter((c) => c.action !== "tie").map((c) => c.name));
  g.open = (name) => (controls.get(name)?.until ?? -1) > g.tick;
  g.until = (name) => controls.get(name)?.until ?? -1;

  function apply(e, restore = false) {
    if (e.type === "shortcut" && e.name === "gangway") {
      if (g.level.shortcut.active || g.level.shortcut.pending) return false;
      g.space.payOut(g.player);
      if (!restore) g.sound("line", g.level.controls.find((s) => s.action === "tie"), 0.26);
      return true;
    }
    if (e.type === "seam" && typeof e.closed === "boolean") {
      if (e.name === "theft" && e.closed) {
        if (g.changed) return false;
        g.changed = true;
        // Reconnecting during the ebb resumes the retreating edge in place.
        g.changedAt = Math.min(e.tick, g.tick);
        if (!restore) g.sound("turn", g.level.pickups[0], 0.59);
        return true;
      }
      if (!levers.has(e.name)) return false;
      const before = controls.get(e.name);
      if (before && !first(before, e)) return false;
      const until = e.closed ? e.tick : e.tick + span[e.name] * RATE;
      const was = g.open(e.name);
      controls.set(e.name, { tick: e.tick, actorId: e.actorId, until });
      if (!was && g.open(e.name)) {
        if (e.name === "sluice") g.threat.wash(Math.min(g.tick, e.tick));
        if (!restore) g.sound(e.name, g.level.controls.find((s) => s.name === e.name), 0.54);
      }
      return true;
    }
    const item = cargo.get(e.id);
    if (item && item.cargo === e.itemId && e.quantity === 1) {
      const previous = owns.get(e.id);
      const owner = { actorId: e.actorId, tick: e.tick };
      if (e.type === "loot") {
        if (previous && (previous.at ? e.tick <= previous.tick : !first(e, previous))) return false;
        owns.set(e.id, owner);
        if (actorId !== e.actorId) loseClaim(g, item);
        else if (restore && !item.bagged) carry(g, item);
        return true;
      }
      if (e.type === "release" && (restore || (previous && !previous.at &&
          previous.actorId === e.actorId && previous.tick < e.tick))) {
        const at = e.at;
        if (!inBounds(at) || Math.abs(g.space.ground(at.x, at.y + 0.003, at.z, 0.012) - at.y) > 0.01 ||
            g.space.hit(at.x, at.y, at.z, 0.01, 0.009)) return false;
        owns.set(e.id, { ...owner, at: here(at) });
        Object.assign(item, here(at), { away: false });
        return true;
      }
    }
    return false;
  }

  function inBounds(e) {
    return e && Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z)
      && Math.abs(e.x) < g.level.bounds.x && Math.abs(e.z) < g.level.bounds.z && e.y >= 0 && e.y < 2.8;
  }

  const publish = (type, data = {}) => {
    const e = event(type, data);
    if (["loot", "release", "shortcut", "seam"].includes(type) && !apply(e)) return false;
    onEvent(e);
    return true;
  };
  g.publish = publish;
  function receive(e) {
    if (!agrees(e) || !validActor(e.actorId) || e.actorId === actorId) return false;
    if (e.type === "noise") {
      if (!inBounds(e) || !(finite(e.loud) > 0)) return false;
      g.sound("other", e, clamp(e.loud), g.space.surface(e));
      return true;
    }
    return apply(e);
  }

  function snapshot() {
    const events = [];
    if (g.changed && !g.level.cooled) events.push(event("seam", { name: "theft", closed: true, tick: g.changedAt }));
    if (g.level.shortcut.active || g.level.shortcut.pending) events.push(event("shortcut", { name: "gangway" }));
    for (const [name, c] of controls) events.push(event("seam", { name, closed: c.until === c.tick, tick: c.tick, actorId: c.actorId }));
    for (const [id, e] of owns) {
      const payload = { ...entry(cargo.get(id)), tick: e.tick, actorId: e.actorId };
      if (e.at) payload.at = here(e.at);
      events.push(event(e.at ? "release" : "loot", payload));
    }
    return { v: 1, ...base(), storyRevision: g.progression.storyRevision, events };
  }
  if (agrees(world) && world.v === 1 && world.storyRevision === g.progression.storyRevision && Array.isArray(world.events)) {
    g.tick = world.tick;
    for (const e of world.events.slice(0, 24)) {
      if (agrees(e) && e.tick <= g.tick && validActor(e.actorId)) apply(e, true);
    }
  }
  return { actorId, receive, snapshot, owns: (it) => {
    const owner = owns.get(it.id);
    return owner?.actorId === actorId && !owner.at;
  } };
}
