import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../src/rules.js";
import { trace } from "../../scripts/hearth-steps.mjs";
import { footsteps } from "../../src/hearth/footsteps.js";
import { spawn } from "../../src/hearth/den.js";
import { IDLE } from "../../src/hearth/input.js";

test("a delayed line can show a first step right away, then settle back to the relay", () => {
  for (const [house, lag, jitter] of [[true, 6, 2], [false, 12, 3]]) {
    const { previewed: a, interpolated: b } = trace(lag, jitter, house);
    assert.equal(a.firstMotionMs, 17);
    assert.ok(a.p95Mm < b.p95Mm / 2);
    assert.ok(a.largestStepMm < 25);
    assert.equal(a.settledMm, 0);
  }
});

test("the walking copy cannot change Blood, fire a click, keep moving through a stall or enter the jar", () => {
  const ticket = { seed: 19, change: 2, progression: { equippedIds: ["felt_wraps"] } };
  const game = createGame(ticket.seed, ticket.change);
  const actor = footsteps(ticket), right = { ...IDLE, x: 1, run: true, take: true };
  const before = game.bytes().slice(), origin = game.player.x;
  actor.arrive(game, { ack: 0, walked: 0 }, [{ itemId: "wax" }]);
  assert.ok(actor.step(1 / 60, right, 1).x > origin);
  for (let i = 0; i < 15; ++i) actor.step(.05, right, 1);
  const last = actor.step(.05, right, 1).x;
  assert.ok(last > origin && last - origin < .15);
  assert.equal(actor.step(.05, right, 1).x, last);
  assert.deepEqual(game.bytes(), before);
  assert.equal(game.events.length, 0);
  game.mode = "jar";
  actor.arrive(game, { ack: 1, walked: 10 }, []);
  assert.equal(actor.step(.02, right, 2), undefined);
});

test("an older relay and a broken connection keep ordinary playback", () => {
  const actor = footsteps(), floor = spawn();
  actor.arrive(floor, { ack: 1 });
  assert.equal(actor.step(.02, IDLE, 1), undefined);
  actor.arrive(floor, { ack: 1, walked: 9 });
  assert.equal(actor.step(.02, null, 2), undefined);
  assert.deepEqual(floor, spawn());
});

test("a page that missed several frames cannot walk those steps twice", () => {
  const actor = footsteps(), at = spawn(), key = { ...IDLE, x: 1 };
  actor.arrive(at, { ack: 0, walked: 0 });
  actor.step(1 / 60, key, 1);
  actor.arrive({ ...at, x: .87, vx: .21 }, { ack: 1, walked: 42 });
  let shown;
  for (let i = 0; i < 19; ++i) shown = actor.step(1 / 60, key, 1);
  assert.equal(shown.x, .87);
  assert.ok(actor.step(.05, key, 1).x > .87);
});
