import { test } from "node:test";
import assert from "node:assert/strict";
import { model, survey } from "./models.mjs";
import { clips, walkerDriver } from "./clips.js";
import { makeBody } from "../../src/walker/body.js";
import { THIEF } from "../../src/layout.js";

test("the authored lengths still describe both sides of the shipped rigs", async () => {
  const subjects = {
    walker: { thigh: 0.49544, shin: 0.56499, arm1: 0.38461, fore1: 0.35836 },
    sleeper: { arm1: 0.55177, fore1: 0.47135 },
    thief: { thigh: 0.03852, shin: 0.04184 },
    hands: { arm1: 0.02913, fore1: 0.02833 },
  };
  for (const [id, expected] of Object.entries(subjects)) {
    const { lengths } = survey(await model(id));
    for (const [part, metres] of Object.entries(expected)) {
      for (const side of ["L", "R"]) {
        assert.ok(Math.abs(lengths[part + "_" + side] - metres) < 0.00001, id + " " + part + " " + side);
      }
    }
  }
  assert.equal(THIEF.height, 0.2);
  assert.equal(THIEF.eye, 0.172);
});

test("the cue sheet drives the original walker API and preserves his root path", async () => {
  const body = makeBody(await model("walker"));
  for (const hz of [24, 60, 120]) {
    const drive = walkerDriver(clips.patrol);
    body.place(drive(0));
    const steps = [];
    let frame;
    for (let i = 0; i < clips.patrol.duration * hz; i++) {
      frame = drive(1 / hz);
      body.update(1 / hz, frame);
      steps.push(...body.steps);
    }
    assert.ok(Math.abs(frame.z + 3.51) < 0.00001, "distance at " + hz);
    assert.ok(steps.length >= 8 && steps.length <= 12, "step count at " + hz);
    assert.ok(body.gait.feet.every(f => !f.swing), "settled at " + hz);
  }
});
