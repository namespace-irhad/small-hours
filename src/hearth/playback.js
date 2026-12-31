// Keep two independent displays of one server night. The local observer can
// turn at the display rate. Only the relay advances time, resolves an action,
// writes a satchel or selects a victim. Smooth positions, never decisions.
import { createGame } from "../rules.js";
import { decoder } from "./state.js";
import { clamp, renderBody } from "./den.js";
import { showCrossing } from "./crossing-view.js";
import { STEP } from "./wire.js";
import { clearGround } from "./scatter.js";
import { footsteps } from "./footsteps.js";

export function decodePatch(s) {
  return Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

// The remote figure needs the same item handles throughout a reach. It has no
// simulation or path finder of its own, and no references to a live inventory.
function visitor(g) {
  return {
    id: g.id, mode: "play", events: [], night: {}, keep: {}, crumb: { ...g.crumb },
    player: { ...g.player, purse: {}, bag: [] },
    body: { ...g.body, sack: {}, left: [] },
    items: g.items.map((it) => ({ ...it })),
    // The second settler reads the same landings and lowered gangway.
    level: { controls: g.level.controls, shortcut: {}, boxes: g.level.boxes },
    footing: g.footing, space: g.space,
    threat: { kind: g.threat.kind, head: {}, next: {} },
  };
}

function position(p) {
  return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch };
}

function observer(game, mode, input) {
  const apply = mode === "house" ? decoder() : null;
  const events = [], p = game.player;
  let from, to, span = 0, elapsed = 0, last, phase;
  function update(data, step) {
    const base = position(p), previous = game.mode;
    if (apply) {
      game.restore(apply(decodePatch(data.patch)));
      // Blood's fresh flag is consumed by the local camera. A server doesn't
      // have one, so it must not reset the owner's look with every picture.
      game.fresh = previous !== "jar" && game.mode === "jar";
    } else if (mode === "home") renderBody(game, data.pose);
    else showCrossing(game, data.view);
    to = position(p);
    from = base;
    span = clamp((step - last) * STEP, 0, .1) * (input ? .66 : 1);
    if (last === undefined || previous !== game.mode ||
        Math.hypot(base.x - to.x, base.y - to.y, base.z - to.z) > .14) {
      span = 0;
      if (input && last === undefined) Object.assign(input, { yaw: p.yaw, pitch: p.pitch });
    }
    // Move over the short arc even when the yaw wraps around at the wall.
    const turn = to.yaw - from.yaw;
    from.yaw = to.yaw - Math.atan2(Math.sin(turn), Math.cos(turn));
    elapsed = 0;
    last = step;
    phase = game.mode;
  }
  function paint(dt) {
    game.events.length = 0;
    if (events.length) game.events.push(...events.splice(0));
    if (!to) return;
    elapsed = Math.min(span, elapsed + dt);
    const k = span > 0 ? elapsed / span : 1;
    for (const name of ["x", "y", "z", "yaw", "pitch"]) p[name] = from[name] + (to[name] - from[name]) * k;
    if (input && phase === "play") p.yaw = input.yaw, p.pitch = input.pitch;
  }
  return {
    game, update, paint,
    get latest() { return to; },
    sound(e) { if (events.length < 48) events.push(e); },
  };
}

export function playback(model, input, local, self, mode = "home", ticket) {
  const native = mode === "home" || mode === "house";
  const other = native ? createGame(ticket?.seed, ticket?.change) : visitor(local);
  if (mode === "house") clearGround(other.player, model.finds);
  const mine = observer(local, mode, input), theirs = observer(other, mode);
  const movement = native ? footsteps(mode === "house" ? ticket : null) : null;
  let seen = false, step = -1;
  function push(frame) {
    if (frame.token !== (ticket?.token ?? "") || frame.step < step) return;
    step = frame.step;
    seen = false;
    for (const data of frame.bodies) {
      if (data.id === self) {
        mine.update(data, step);
        if (mode === "home") movement.arrive(data.pose, frame);
      } else { theirs.update(data, step); seen = true; }
    }
    for (const e of frame.events) {
      if (e.type === "world" || e.type === "thimble") continue; // Handled once, outside either pose.
      mine.sound(e);
      if (e.from && e.from !== self) theirs.sound(e);
    }
    if (mode === "home") {
      model.countdown = frame.count;
      model.projection = frame.projection;
      model.ferry = frame.ferry ?? null;
      model.pull = frame.pull ?? null;
    } else if (mode === "house") {
      const finds = model.finds;
      model.help = frame.help ?? 0;
      for (let i = 0; i < finds.length; i++) finds[i].owner = frame.claims[i];
      for (const [i, version, x, y, z, turn, padded, rest = 0] of frame.laid ?? []) {
        if (finds[i]?.version < version) Object.assign(finds[i], { version, x, y, z, turn, padded: !!padded, rest });
      }
      model.cargo = frame.cargo ? frame.cargo.map((i) => finds[i]) : finds.filter((f) => f.owner === self);
      movement.arrive(local, frame, model.cargo);
      model.otherPocket = frame.otherPocket?.map((i) => finds[i]);
    } else {
      model.cargo = [...local.player.bag, ...local.body.left].filter((i) => i.trade)
        .map((i) => ({ id: i.id, itemId: i.cargo, quantity: 1 }));
    }
  }
  return {
    push,
    paint(dt, wish, seq) {
      mine.paint(dt);
      const preview = movement?.step(dt, wish, seq);
      if (preview) {
        if (mode === "home") renderBody(local, preview);
        else {
          local.player.x = preview.x;
          local.player.z = preview.z;
        }
      }
      if (seen) theirs.paint(dt);
    },
    get guest() { return seen ? other : null; },
    get position() { return mine.latest; },
    get step() { return step; },
  };
}
