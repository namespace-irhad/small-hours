import { test } from "node:test";
import assert from "node:assert/strict";
import { walkCheck } from "./walk-check.mjs";

function measured(result, names) {
  for (const key of names) {
    const m = result.measures[key];
    assert.ok(m?.n > 0, result.name + " did not exercise " + key);
    assert.equal(m.out, 0, JSON.stringify({ name: result.name, rate: result.rate, key, first: m.first }));
  }
}

const joints = ["twist", "roll", "wrist", "wristSide", "elbow", "shoulder", "armHeadGap", "forearmGap", "armLegGap", "upperLegGap"];

test("a sound on either side interrupts breathing and turns the nearer ear", async () => {
  for (const [name, side] of [["listen", 1], ["hark", -1]]) {
    const r = await walkCheck({ name, rate: 30, skin: false, trace: true });
    measured(r, ["earError", "breathRate", "headTurnRate", "restSupport"]);
    const listen = r.trace.filter(frame => frame.listening > 1.72);
    assert.ok(listen.length >= 55);
    for (const row of listen) assert.equal(row.ear, side);
  }
});

test("all five pads brace before the walker pushes back up", async () => {
  const r = await walkCheck({ name: "peer", rate: 30 });
  measured(r, [...joints, "padHeightMM", "padSlipMM", "fingerFloorMM", "lampStandMM"]);
  assert.ok(r.measures.padHeightMM.n >= 50);
  assert.ok(r.measures.padSlipMM.max.value < 0.6);
});

test("the intercept closes on the target, the sidestep escapes the actual rules", async () => {
  for (const name of ["catch", "escape"]) {
    const r = await walkCheck({ name, rate: 60 });
    measured(r, [...joints, "reachErrorMM", "fingerFloorMM", "wristSpeed", "upperTurnRate", "sleeveRoomMM"]);
    if (name === "catch") {
      measured(r, ["catchMM", "heldGaze", "headTurnRate"]);
      assert.equal(r.measures.catchMM.n, 1);
      assert.ok(Math.abs(r.measures.catchMM.min.time - 1.8333) < 0.018);
    } else {
      assert.equal(r.measures.catchMM, undefined);
      assert.equal(r.measures.heldGaze, undefined);
    }
  }
});

test("release clears the curved glass, lands on wood and lifts off the edge", async () => {
  for (const rate of [30, "hitch"]) {
    const r = await walkCheck({ name: "glass", rate });
    measured(r, [...joints, "glassGapMM", "boardGapMM", "glassSeatMM", "boardRestMM", "propMM"]);
    assert.ok(r.measures.glassSeatMM.n > 20);
    assert.ok(r.measures.boardRestMM.n > 100);
    assert.ok(r.measures.transferOffsetMM.max.value > 40, "the fingers should lift above the rim");
  }
});
