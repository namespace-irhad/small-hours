// Feed the real room deterministic keys through an ordered, delayed line.
// Compare both ways of drawing the keeper with the same walk on a local floor.
// These are simulated transport times. No screen, GPU or actual network timing.
import assert from "node:assert/strict";
import { Room } from "../server/room.js";
import { createGame } from "../src/rules.js";
import { IDLE } from "../src/hearth/input.js";
import { playback } from "../src/hearth/playback.js";
import { inside, spawn, walkDen } from "../src/hearth/den.js";
import { STEP } from "../src/hearth/wire.js";
import { houseFinds, stepThief, traveller } from "../src/hearth/house-run.js";

const route = [
  [36, {}],
  [84, { z: -1, run: true }],
  [90, { x: -1, low: true }],
  [42, {}],
  [78, { z: 1, x: 1, run: true }],
  [76, { z: 1, yaw: .39 }],
  [36, { x: -1, run: true }],
  [90, { z: -1, run: true, yaw: 1.21 }],
  [50, { x: 1, run: true, yaw: -.4 }],
  [140, { z: -1, x: -1, run: true, yaw: 2.71 }],
  [210, {}],
];

const passage = [
  [36, {}], [250, { z: -1 }], [456, { x: 1 }], [416, { z: -1 }], [46, {}],
  [2, { take: true }], [36, {}], [130, { z: 1, low: true }], [140, { z: 1 }], [210, {}],
];

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) * 1000;
function stats(ticket) {
  const game = createGame(ticket?.seed, ticket?.change), input = { ...IDLE }, errors = [];
  const view = playback({ finds: houseFinds(ticket?.seed) }, input, game, "a", ticket?.id, ticket);
  const first = { x: game.player.x, z: game.player.z };
  if (!ticket) Object.assign(first, spawn());
  let moved, max = 0, old = first;
  return {
    view,
    draw(i, reference, raw, seq) {
      Object.assign(input, raw);
      view.paint(STEP * 2, raw, seq);
      const p = game.player;
      if (!ticket) assert.ok(inside(p.x, p.z), "in the walls");
      if (i >= route[0][0] && !moved && gap(first, p) > .2) moved = i + 2 - route[0][0];
      errors.push(gap(p, reference));
      max = Math.max(max, gap(p, old));
      old = { x: p.x, z: p.z };
    },
    report(truth) {
      errors.sort((a, b) => a - b);
      return { firstMotionMs: Math.round(moved * STEP * 1000), p95Mm: +errors[Math.floor(.95 * errors.length)].toFixed(3),
        largestStepMm: +max.toFixed(3), settledMm: +gap(old, truth).toFixed(3) };
    },
  };
}

export function trace(oneWay, spread = 0, house = false) {
  const room = new Room("CANDLE", {}), down = [], up = [];
  let i = 0, seq = 0, n = 0, live = false;
  function deliver(queue, packet, when) {
    const jitter = Math.round(Math.sin(++n * 2.73) * spread);
    queue.push({ when: Math.max(queue.at(-1)?.when ?? 0, when + oneWay + jitter), packet });
  }
  const host = {
    writable: () => true, close() {},
    send(m) {
      if (!live || m.type !== "frame") return;
      const frame = structuredClone(m);
      if (m.step === 0) {
        delayed.view.push(frame);
        current.view.push(frame);
      } else deliver(down, frame, m.step);
    },
  };
  assert.equal(room.connect(host, { op: "host", equippedIds: ["felt_wraps"] }), null);
  if (house) {
    host.receive({ type: "touch", object: "house", aim: spawn() });
    room.launch();
  }
  const seat = room.members.get("a"), ticket = seat.ticket;
  const actor = house && traveller(ticket, createGame(ticket.seed, ticket.change));
  const finds = houseFinds(ticket?.seed), reference = house ? actor.game.player : spawn();
  const delayed = stats(ticket), current = stats(ticket);
  live = true;
  room.frame(seat);
  for (const [count, move] of house ? passage : route) {
    const raw = { ...IDLE, ...move };
    for (let t = 0; t < count; t += 2) {
      while (down[0]?.when <= i) {
        const frame = down.shift().packet;
        delayed.view.push(frame);
        current.view.push(frame);
      }
      if (t % 18 === 0) deliver(up, { type: "input", token: ticket?.token ?? "", seq: ++seq, wish: raw }, i);
      for (let k = 0; k < 2; k++) {
        while (up[0]?.when <= i + k) host.receive(up.shift().packet);
        room.tick();
        if (house) stepThief(actor, finds, STEP, raw);
        else walkDen(reference, STEP, raw);
      }
      delayed.draw(i, reference, raw);
      current.draw(i, reference, raw, seq);
      i += 2;
    }
  }
  const pose = house ? seat.actor.game.player : seat.pose;
  room.close();
  return { where: house ? "House" : "burrow", roundTripMs: Math.round(2 * oneWay * STEP * 1000), jitterMs: Math.round(spread * STEP * 1000),
    interpolated: delayed.report(pose), previewed: current.report(pose) };
}

if (import.meta.main) {
  for (const house of [false, true]) for (const [lag, jitter] of [[0, 0], [6, 0], [6, 2], [12, 3]])
    console.log(JSON.stringify(trace(lag, jitter, house)));
}
