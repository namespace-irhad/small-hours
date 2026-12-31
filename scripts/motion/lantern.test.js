import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { makeBody } from "../../src/walker/body.js";
import { makeRoom } from "../../src/walker/clear.js";
import { clips, walkerDriver } from "./clips.js";
import { boxDistance, wireSweep } from "./metal.js";
import { model } from "./models.mjs";
import { walkCheck } from "./walk-check.mjs";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, [a, b].join(" vs "));

test("sweep stops at the first side of thin or narrow obstacles", () => {
  const jamb = { min: [0.45, 0, -0.8], max: [0.505, 2, 0.3] };
  const room = makeRoom([jamb]);
  room.follow(0, 0);
  close(room.sweep(0, 0, 1, 0, 1, 0.1, 0.3, 1), 0.35);
  close(room.sweep(0.9, 0, -1, 0, 1, 0.1, 0.3, 1), 0.295);
  close(room.sweep(0, 0, 1, 0, 1, 0.1, 2.1, 2.45), 1);
  close(room.sweep(0, 0, -1, 0, 1, 0.1, 0.3, 1), 1);
  close(room.sweep(0, 0, 0, -1, 1, 0.1, 0.3, 1), 1);
  close(boxDistance({ x: 0.475, y: 0.3, z: 0 }, jamb), -0.025);
  close(boxDistance({ x: 0.805, y: 0.3, z: 0.7 }, jamb), 0.5);
});

test("wire supports the posed hand throughout the hinge arc", async () => {
  const object = await model("walker"), lamp = await model("lamp");
  const body = makeBody(object), driver = walkerDriver(clips.patrol);
  body.place(driver(0));
  for (let i = 0; i < 150; i++) body.update(1 / 60, driver(1 / 60));
  object.updateMatrixWorld(true);
  body.hangLamp(lamp);
  lamp.updateMatrixWorld(true);
  const sweep = wireSweep(object);
  for (const angle of [-0.26, -0.13, 0, 0.13, 0.26]) {
    const transform = lamp.matrixWorld.clone().multiply(new Matrix4().makeRotationX(angle - body.lampBody.tilt));
    const { gaps, cap } = sweep(transform);
    // A small sink into soft skin is acceptable. A crossing centreline
    // would measure −1.55 mm or worse.
    assert.ok(Math.min(...gaps) > -0.65, JSON.stringify({ angle, gaps }));
    assert.ok(Math.min(...gaps.slice(4, 7)) < 0.7 && Math.min(...gaps.slice(7, 10)) < 0.7);
    assert.ok(cap > 15, JSON.stringify({ angle, cap }));
  }
});

test("a zero-length frame cannot move the lamp or detach the flame", async () => {
  const object = await model("walker"), lamp = await model("lamp");
  const body = makeBody(object), driver = walkerDriver(clips.bend);
  body.place(driver(0));
  for (let i = 0; i < 270; i++) body.update(1 / 60, driver(1 / 60));
  const flame = body.lamp(new Vector3());
  for (let i = 0; i < 10; i++) body.update(0, driver(0));
  body.hangLamp(lamp);
  lamp.updateMatrixWorld(true);
  close(flame.distanceTo(body.lamp(new Vector3())), 0);
  close(flame.distanceTo(new Vector3(0, -0.176, 0).applyMatrix4(lamp.matrixWorld)), 0);
});

test("wire, light and base stay together through slow frames and tiny updates", async () => {
  for (const [name, rate] of [["patrol", 30], ["peer", "hitch"], ["peer", "paused"], ["house", 60]]) {
    const result = await walkCheck({ name, rate });
    const keys = ["lampSpeed", "lampTurnRate", "lampGapMM", "lampCover", "embedded", "flameErrorMM", "lampFloorMM", "lampBodyGap"];
    if (name === "peer") keys.push("lampStandMM", "lampDriftMM");
    if (name === "house") keys.push("lampRoomMM");
    for (const k of keys) {
      const { out, first, n } = result.measures[k];
      assert.ok(n > 0, k);
      assert.equal(out, 0, JSON.stringify({ name, rate, k, first }));
    }
    assert.ok(result.measures.lampCover.min.value >= 3);
  }
});
