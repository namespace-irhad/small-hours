import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { armAngles, legAngles, recorder, segmentGap, supportError, timeline } from "./measure.js";
import { sections } from "./skin.js";
import { walkCheck } from "./walk-check.mjs";
import { clips } from "./clips.js";

const v = (x, y, z) => new Vector3(x, y, z);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + " != " + y);

test("hinge signs and hand axes are invariant to a shared yaw", () => {
  const turn = new Quaternion().setFromAxisAngle(v(0, 1, 0), -2.4);
  const at = (x, y, z) => v(x, y, z).applyQuaternion(turn).add(v(-2, 4, 5));
  const hip = at(0, 2, 0), knee = at(0, 1, -1), ankle = at(0, 0, 0);
  const leg = legAngles(hip, knee, ankle, turn, turn);
  near(leg.knee, 90);
  near(leg.hip, 45);
  near(leg.ankle, 45);
  near(legAngles(hip, at(0, 1, 1), ankle, turn, turn).knee, -90);
  const arm = armAngles(hip, knee, ankle, turn, turn, { forward: [0, -1, 0], side: [1, 0, 0] });
  near(arm.shoulder, 45);
  near(arm.elbow, 90);
  near(arm.wrist, 45);
  near(arm.wristSide, 0);
});

test("capsules flag crossings, including endpoints and parallel bones", () => {
  const a = v(-1, 0, 0), b = v(1, 0, 0);
  near(segmentGap(a, b, v(0, -1, 0), v(0, 1, 0)), 0);
  near(segmentGap(a, b, v(1, -1, 1), v(1, 1, 1)), 1);
  near(segmentGap(a, b, v(0, 2, 0), v(4, 2, 0)), 2);
  near(segmentGap(a, b, v(4, 2, 0), v(0, 2, 0)), 2);
  near(segmentGap(a, b, v(3, 0, 0), v(3, 0, 0)), 2);
});

test("project the mass proxy against the hull of its supporting soles", () => {
  const points = [v(1, 0, 1), v(-1, 0, -1), v(1, 0, -1), v(-1, 0, 1), v(0, 0, 0)];
  near(supportError(points, v(0, 1, 0)), 0);
  near(supportError(points, v(-1, 1, 1)), 0);
  near(supportError(points, v(2, 3, -2)), Math.SQRT2);
  assert.equal(supportError([], v(0, 2, 1)), null);
});

test("a wire sample distinguishes supporting skin below from palm overhead", () => {
  const points = [-0.01, 0.04].flatMap(y => [v(-1, y, -1), v(0, y, 1), v(1, y, -1)]);
  const sheet = { points, triangles: [0, 1, 2, 3, 5, 4] };
  assert.deepEqual(sections(sheet, 0, 0), [{ y: -0.01, up: true }, { y: 0.04, up: false }]);
  assert.deepEqual(sections(sheet, 0.9, 0.9), []);
});

test("keep the first failing sample and worst times, never smooth out an outlier", () => {
  const record = recorder({ test: [-1, 1] });
  [0, 2, -3, 0, 4].forEach((x, i) => {
    record.begin(i, 1);
    record.row("test", x, "L");
  });
  const c = record.finish().test;
  assert.deepEqual([c.first.time, c.min.time, c.max.time, c.p50, c.p95, c.out], [1, 2, 4, 0, 4, 3]);
  assert.throws(() => record.row("test", NaN));
});

test("irregular and halted frames stay within the game's dt range", () => {
  for (const rate of [24, 30, 60, 120, "jitter", "hitch", "paused"]) {
    const steps = [...timeline(1, rate)];
    assert.ok(steps.every(step => step.dt > 0 && step.dt <= 0.1));
    near(steps.at(-1).t, 1);
  }
  assert.throws(() => [...timeline(1, "unknown")]);
});

test("a real pose samples all four limbs, skin, wire and flame", async () => {
  const clip = { ...clips.patrol, duration: 1.8 };
  const result = await walkCheck({ clip, rate: 30 });
  const m = result.measures;
  assert.equal(result.frames, 54);
  assert.equal(m.hip.n, 108);
  assert.equal(m.elbow.n, 108);
  assert.equal(m.penetration.n, 108);
  assert.equal(m.flameErrorMM.n, 54);
  assert.ok(m.lampCover.n >= 17 && m.soleSlip.n > 50);
  assert.equal(m.planSlip.max.value, 0);
  assert.equal(m.flight.max.value, 0);
});
