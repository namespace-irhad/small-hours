import { test } from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { gentle } from "../../src/holds.js";
import { thiefCheck } from "./thief-check.mjs";

function inspect(r, keys) {
  for (const k of keys) assert.ok(r.measures[k]?.n > 0, r.name + " missing " + k);
  for (const [name, metric] of Object.entries(r.measures))
    assert.equal(metric.out, 0, r.name + " " + name + " " + JSON.stringify([metric.min, metric.max]));
}

test("a held flag arriving between two position samples has no half-height jump", () => {
  const settle = gentle(), o = new Group(), it = { name: "honey", held: false };
  const game = { mode: "play", player: { x: 0, y: 0, z: 0, grounded: true }, items: [it] };
  const food = new Map([[it.name, o]]);
  function frame(y, held) {
    o.position.set(0, y, -0.084);
    it.held = held;
    return settle(game, food, 1 / 60);
  }
  frame(0, false);
  frame(0.042, true);
  frame(0.084, true);
  assert.ok(o.position.y > 0 && o.position.y < 0.003);
  for (let n = 0; n < 32; n++) frame(0.084, true);
  assert.equal(o.position.y, 0.084);
  assert.equal(frame(0.042, false).name, "honey");
  frame(0, false);
  assert.ok(o.position.y > 0.081 && o.position.y < 0.084);
  game.player.act = { kind: "seize" };
  assert.equal(frame(0, false), undefined);
  delete game.player.act;
  assert.equal(frame(0, false), undefined);
});

test("the shoulders support both sides of the tipping pot until it settles", async () => {
  let tipped = false, released = false;
  const r = await thiefCheck({ name: "pot", rate: 30, dense: true, inspect({ game, actor }) {
    tipped ||= game.goods.tilt > 0.23;
    released ||= actor.hands.task.vessel?.down > 0.92;
  } });
  assert.ok(tipped && released);
  inspect(r, ["dishSpeed", "dishSwitch", "gripGapMM", "pairGapMM", "placeGapMM", "objectDepthMM",
    "headDepthMM", "cowlP98", "sleeveDepthMM", "armThighMM", "armSpanMM", "wrist"]);
});

test("the working hand reaches the moving knob while the support hand braces the dish", async () => {
  let removed = false;
  const r = await thiefCheck({ name: "cover", rate: 30, dense: true, inspect({ game }) {
    removed ||= game.goods.lidOff;
    assert.ok(!game.player.carrying);
  } });
  assert.ok(removed);
  inspect(r, ["knobGapMM", "knobPairMM", "braceGapMM", "headDepthMM", "clothDepthMM", "idleMargin"]);
  assert.deepEqual(r.phases.map(p => p.action), ["idle", "seize", "lid", "idle"]);
});
