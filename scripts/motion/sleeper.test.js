import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { heavy, breathing, sleeperPlan } from "../../src/monster/motion.js";
import { makeSleeper } from "../../src/monster/pose.js";
import { model } from "./models.mjs";
import { sleeperClips, sleeperDriver } from "./sleeper-clips.js";
import { sleepCheck } from "./sleep-check.mjs";

test("a held target gives the same response across uneven frame partitions", () => {
  for (const damping of [0.83, 1]) {
    const a = heavy(-0.4), b = heavy(-0.4);
    for (let i = 0; i < 12; i++) a.go(0.72, 0.26, 1 / 60, damping);
    for (const dt of [0.0001, 0.0999, 0.083, 0, 0.017]) b.go(0.72, 0.26, dt, damping);
    assert.ok(Math.abs(a.x - b.x) < 1e-12);
    assert.ok(Math.abs(a.v - b.v) < 1e-12);
    b.reset();
    assert.equal(b.go(1, 0.1, 0), -0.4);
  }
});

test("intake starts low, then the ribs and chin follow through a quiet loop", () => {
  const breath = breathing(sleeperPlan());
  const at = p => ({ ...breath.update(1 / 60, { breath: p, snore: 1 }, 0) });
  const samples = Array.from({ length: 324 }, (_, i) => at(i / 324));
  const rise = samples[78];
  assert.ok(rise.belly > rise.ribs && rise.ribs > rise.chin && rise.chin > 0);
  const fall = samples[239];
  assert.ok(fall.belly < fall.ribs && fall.ribs < fall.chin);
  const seam = at(0);
  assert.ok(Math.abs(seam.belly - samples.at(-1).belly) < 1e-6);
  assert.ok(Math.abs(seam.chin - samples.at(-1).chin) < 0.001);
});

test("reported sleeper joints are the skinned rig, and placement clears a carry", async () => {
  const object = await model("sleeper"), body = makeSleeper(object);
  const snapshot = () => {
    object.updateMatrixWorld(true);
    const result = {};
    object.traverse(o => {
      if (!o.isBone) return;
      assert.ok(o.getWorldPosition(new Vector3()).distanceTo(body.bones[o.name]) < 1e-6, o.name);
      assert.ok(Math.abs(body.turns[o.name].length() - 1) < 1e-6, o.name);
      result[o.name] = o.matrixWorld.toArray();
    });
    return result;
  };
  const original = snapshot(), run = sleeperDriver(sleeperClips.hearth);
  let game;
  for (let frame = 0; frame < 188; frame++) {
    game = run(1 / 30);
    body.update(1 / 30, game.monster);
    if (frame % 30 === 0) snapshot();
  }
  assert.equal(game.mode, "caught");
  body.place();
  assert.deepEqual(snapshot(), original);
});

test("the first waking look is visible and the seated supports stay put", async () => {
  const report = await sleepCheck({ name: "wake", clip: { ...sleeperClips.wake, duration: 5.2 }, rate: 30 });
  assert.ok(report.events.some(e => e.state.startsWith("stir/")));
  assert.ok(report.events.some(e => e.state.startsWith("search/")));
  for (const key of ["wakeBlink", "soleSlipMM", "soleGapMM", "seatMM", "support", "restPalmMM", "spanMM"])
    assert.equal(report.measures[key].out, 0, key);
});

test("a board slap and a ground catch meet the actual surface at impact", async () => {
  for (const name of ["board", "hearth"]) {
    const r = await sleepCheck({ name, rate: 60 });
    assert.ok(r.events.some(e => e.state === "reach/strike/caught"));
    for (const key of ["wrist", "wristSide", "elbow", "kneeGapMM", "slapGapMM", "contactMM", "carryMM", "heldGaze"]) {
      assert.ok(r.measures[key]?.n > 0, key);
      assert.equal(r.measures[key].out, 0, name + " " + key);
    }
  }
});
