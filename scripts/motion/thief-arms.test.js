import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { sight } from "../../src/figure/sight.js";
import { thiefCheck } from "./thief-check.mjs";

function inspect(result, required) {
  for (const k of required) assert.ok(result.measures[k]?.n, result.name + " did not sample " + k);
  for (const [name, m] of Object.entries(result.measures)) {
    assert.equal(m.out, 0, result.name + " " + name + " " + JSON.stringify([m.min, m.max]));
  }
}

test("the support hand follows the loaded hem, comes away and clears the bent leg", async () => {
  let peak = 0, released = false, free = false;
  const r = await thiefCheck({ name: "slip", rate: 30, inspect({ game, actor }) {
    const { task } = actor.hands;
    peak = Math.max(task.lower, peak);
    if (peak > 0.5 && !game.body.hasSack) released = true;
    if (released && task.hold === 0 && !task.lower) free = true;
  } });
  inspect(r, ["hemGapMM", "armThighMM", "twist", "wrist", "armSpanMM", "wristTurnRate"]);
  assert.ok(r.measures.hemGapMM.n > 30 && peak > 0.8 && released && free);
});

test("the long reach plants, pinches and returns the coin to the bag without moving the rules root", async () => {
  let stored = false, offset = 0, landing = 0;
  const r = await thiefCheck({ name: "farCoin", rate: 30, dense: true, inspect({ game, actor }) {
    const { figure } = actor, a = game.player.act;
    offset = figure.viewOffset.length();
    if (a?.kind === "loot" && a.t < 0.32) landing += figure.contacts.length;
    stored ||= game.player.bag.some(it => it.name === "coin");
  } });
  inspect(r, ["armSpanMM", "shoulderMM", "armThighMM", "fingerFloorMM", "gripGapMM",
    "pairGapMM", "objectDepthMM", "extraAcceleration", "tokenX", "tokenY", "shirtInView"]);
  assert.ok(stored && landing && offset < 0.00001);
  assert.ok(r.distance < 0.0001);
  assert.ok(r.measures.pairGapMM.max.value < 0.8);
  assert.deepEqual(r.phases.map(p => p.action), ["idle", "loot", "idle"]);
});

test("a near wall blocks only the extra translation, which dies away on interruption", () => {
  const view = sight(), eye = new Vector3();
  const pose = { work: { by: 1 }, at: { head: new Vector3(0, 0.09, -0.085) },
    q: { head: new Quaternion() } };
  const game = { mode: "play", body: { low: 0 }, player: {
    x: 0, z: 0, grounded: true, act: { kind: "loot", t: 0.32, from: { x: 0, z: -0.115 } },
  } };
  const edge = { ground: (x, z) => z < -0.013 ? null : 0 };
  const step = dt => view.update(dt, game, pose, eye.set(0, 0.136, 0), -1, 0, edge);
  for (let i = 0; i < 30; ++i) {
    step(1 / 60);
    assert.ok(eye.z >= -0.013 && game.player.z === 0);
  }
  assert.ok(eye.z < -0.007);
  game.player.act = null;
  step(0.1);
  assert.ok(eye.z > -0.004);
  for (let i = 0; i < 45; ++i) step(1 / 60);
  assert.equal(view.correction.length(), 0);
});
