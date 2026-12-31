import { test } from "node:test";
import assert from "node:assert/strict";
import { makeBody } from "../../src/walker/body.js";
import { model } from "./models.mjs";
import { clips, walkerDriver } from "./clips.js";
import { walkCheck } from "./walk-check.mjs";
import { stridePlan } from "../../src/walker/stride.js";

function check(report, keys) {
  for (const k of keys) {
    const c = report.measures[k];
    assert.ok(c?.n, k + " was not sampled");
    assert.equal(c.out, 0, [report.name, report.rate, k, JSON.stringify(c.first)].join(" "));
  }
}

const stance = ["knee", "ankle", "ankleSide", "hip", "miss", "legGap", "support", "footSpeed",
  "planSlip", "bearingSlip", "soleSlip", "float", "penetration", "flight"];

test("scale dimensions and period from measured length, bound editable controls", () => {
  const full = stridePlan(), small = stridePlan({ l1: 0.49544 / 4, l2: 0.56499 / 4 });
  assert.ok(Math.abs(full.walking - small.walking * 4) < 1e-7);
  assert.ok(Math.abs(full.time - small.time * 2) < 1e-7);
  const limits = stridePlan(null, { width: -10, step: 10, lift: NaN });
  assert.deepEqual([limits.width, limits.step, limits.lift], [0.9, 1.1, 1]);
});

test("patrol support, weight exchange, brake and counter-rotation", async () => {
  const result = await walkCheck({ name: "patrol" });
  check(result, [...stance, "footSwitchSpeed", "yawWind", "restSupport", "centerSpeed"]);
  const { steady, events } = result;
  assert.ok(steady.hz > 0.95 && steady.hz < 1.2);
  assert.ok(steady.step > 0.38 && steady.step < 0.47);
  assert.ok(steady.stride > 0.78 && steady.stride < 0.91);
  assert.ok(steady.double > 0.23 && steady.double < 0.43);
  assert.equal(steady.longestFlight, 0);
  assert.ok(steady.rise > 0.018 && steady.rise < 0.065);
  assert.ok(steady.yawCorrelation < -0.5);
  assert.ok(steady.headRMS < 0.7 * steady.pelvisRMS);
  assert.ok(events[0].t > 1 && events[0].t < 1.9, "pressure shift before the first step");
  assert.ok(events.at(-1).t < 11, "settled by eleven seconds");
});

test("quick S turn, old crossover, interrupted starts, deep squat and pin changes", async () => {
  const stress = { seed: 1, step: 1.1, width: 0.9, kneeLead: 1.45, lift: 0.7, transfer: 1.2 };
  for (const [name, rate, rig] of [["bend", 60], ["weave", 60, stress], ["hesitate", "jitter"], ["reach", 24], ["peer", "hitch"]]) {
    const result = await walkCheck({ name, rate, rig });
    check(result, stance);
    if (result.events.length) check(result, ["footSwitchSpeed", "yawWind"]);
  }
});

test("placement clears old contacts, angular inertia, gaze and random streams", async () => {
  const body = makeBody(await model("walker"));
  function run(name, duration) {
    const drive = walkerDriver(clips[name]);
    body.place(drive(0));
    assert.deepEqual(body.steps, []);
    const points = [];
    for (let frame = 0; frame < duration * 60; frame++) {
      body.update(1 / 60, drive(1 / 60));
      if (frame % 15 === 0) {
        const joints = Object.values(body.bones).map(p => p.toArray());
        points.push([joints, body.lampBody.at.toArray(), body.act, body.how]);
      }
    }
    return points;
  }
  const before = run("patrol", 3);
  run("reach", 2.2);
  run("sniff", 2.7);
  assert.deepEqual(run("patrol", 3), before);
});
