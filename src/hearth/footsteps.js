// The relay owns the position used for all decisions. It tells us how many
// ticks it has already walked with a particular input. Replay the rest at
// its own cadence on the safe floor or via Blood's movement-only export.
// No second simulation of a heist, companion, pickup, monster or clock.
import { createGame } from "../rules.js";
import { FINDS } from "./catalog.js";
import { dressCopy } from "./house-run.js";
import { STEP } from "./wire.js";
import { inside, walkDen } from "./den.js";
import { IDLE, wish } from "./input.js";

// Leave room for one more frame when an acknowledgement is already late.
// Never draw more than 15 cm beyond the last authoritative position.
const lead = .15, horizon = .24;
const length = 40;

function walk(body, dt, controls) {
  for (; dt >= STEP; dt -= STEP) walkDen(body, STEP, controls);
  if (dt > 1e-7) walkDen(body, dt, controls);
}

// The only values ever read back into the rendering of a real House game
// are X and Z on ordinary level ground. Leave the body, elevation, hands,
// contacts, noise, carried objects, climbing and even a fall to the relay.
function levelGround({ seed, change, progression }) {
  const copy = createGame(seed, change), p = copy.player;
  const memory = copy.bytes(), snapshot = new Uint8Array(memory.length);
  let grams = 0, rest, stopped;
  return {
    read(game, cargo) {
      const who = game.player;
      if (game.mode !== "play" || !game.body.hasSack || game.body.slip || who.act || who.purse.looking ||
          who.climbing || !who.grounded || who.carrying) return false;
      snapshot.set(game.bytes());
      grams = cargo.reduce((sum, item) => sum + FINDS[item.itemId].grams, 0);
      return true;
    },
    start(out) {
      memory.set(snapshot);
      dressCopy(copy, progression.equippedIds, grams);
      out.x = p.x;
      out.z = p.z;
      stopped = false;
      rest = 0;
    },
    walk(out, dt, key) {
      if (key.look || key.hold) stopped = true;
      if (stopped) return;
      rest += dt;
      for (; rest + 1e-8 >= STEP; rest -= STEP) {
        const y = p.y, low = copy.body.low;
        copy.walk(key.x, key.z, key.yaw, key.run);
        // The walk export accepts direction, speed and angle. Preserve the
        // last real crouch when Space stays held. Roof checks can bend lower.
        if (key.low && low > copy.body.low) copy.body.low = low;
        if (!p.grounded || p.climbing || Math.abs(p.y - y) > .001) { stopped = true; return; }
        out.x = p.x;
        out.z = p.z;
      }
    },
  };
}

export function footsteps(houseTicket) {
  const floor = houseTicket ? levelGround(houseTicket) : null;
  const move = floor?.walk ?? walk;
  const commands = [], preview = {}, shown = {};
  let clock = 0, source, accepted, start = 0, sent = 0, first = true;
  let dx = 0, dz = 0;
  function project() {
    if (floor) floor.start(preview);
    else Object.assign(preview, source);
    let time = start;
    const end = Math.min(clock, start + horizon);
    let held = accepted?.wish ?? IDLE;
    for (const change of commands) {
      const at = Math.min(end, change.time);
      if (at > time) move(preview, at - time, held);
      held = change.wish;
      time = Math.max(time, at);
      if (time >= end) break;
    }
    if (end > time) move(preview, end - time, held);
  }
  function reset() {
    commands.length = 0;
    source = accepted = undefined;
    dx = dz = sent = 0;
    first = true;
  }
  function arrive(pose, { ack, walked }, cargo) {
    // Older relay copies send ordinary poses. Let the standard interpolation
    // handle those, and fall back to it if we ever lose the command history.
    if (!Number.isSafeInteger(walked) || walked < 0 || !Number.isSafeInteger(ack)) return reset();
    if (floor && !floor.read(pose, cargo)) return reset();
    while (commands.length && commands[0].seq <= ack) accepted = commands.shift();
    const warm = accepted && accepted.seq === ack && walked * STEP < .5;
    const at = warm ? accepted.time + walked * STEP : commands[0]?.time ?? clock;
    // When the page missed frames the relay may have walked *more* than
    // our local clock. Never replay those steps while the page catches up.
    start = Math.max(at, clock - lead);
    source = pose;
    if (!warm) accepted = undefined;
    if (first) return;
    // Arrival jitter can give a correction of a few millimetres. Take this
    // out over the following frames. A real relocation snaps immediately.
    project();
    dx = shown.x - preview.x;
    dz = shown.z - preview.z;
    if (dx * dx + dz * dz > .05**2) dx = dz = 0;
  }
  function step(dt, raw, sequence) {
    if (!raw || !source || !Number.isSafeInteger(sequence)) {
      if (source) reset();
      return;
    }
    if (sequence > sent) {
      if (commands.length >= length) return reset();
      commands.push({ seq: sequence, time: clock, wish: wish(raw) });
      sent = sequence;
    }
    clock += Math.max(0, Math.min(.1, dt));
    project();
    const decay = Math.exp(-dt * 32);
    dx *= decay;
    dz *= decay;
    Object.assign(shown, preview);
    if (floor || inside(preview.x + dx, preview.z + dz)) {
      shown.x += dx;
      shown.z += dz;
    }
    shown.yaw = raw.yaw;
    shown.pitch = raw.pitch;
    first = false;
    return shown;
  }
  return { arrive, step };
}
