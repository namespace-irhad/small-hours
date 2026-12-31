import { test } from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { createGround } from "../../src/figure/ground.js";
import { leg, carriedLoad, sackLoad, thiefPlan } from "../../src/figure/motion.js";
import { createPose } from "../../src/figure/pose.js";
import { thiefCheck } from "./thief-check.mjs";

function check(result, fields) {
  for (const name of fields) {
    const c = result.measures[name];
    assert.ok(c?.n, result.name + " has no samples for " + name);
    assert.equal(c.out, 0, result.name + " " + name + " at " + JSON.stringify(c.first));
  }
}

const bounds = ["hip", "hipSide", "knee", "ankle", "ankleSide", "hipSpanMM", "shinGapMM",
  "feetGapMM", "kneesGapMM", "planSlip", "bearingSlip", "slip", "penetration", "supportGap",
  "heelTurnRate", "ankleSpeed", "kneeSpeed", "pelvisSpeed", "centerSpeed", "switchStep"];
const seam = ["cycleRoot", "cycleFoot", "cycleTurn", "footSwitchSpeed", "footSwitchTurn"];
const marks = ["printYMM", "printDistanceMM"];
const read = (name, rate = 60) => thiefCheck({ name, rate, legsOnly: true });

test("metres and load are explicit and the study cannot override game data", () => {
  assert.ok(leg > 0.0802 && leg < 0.0805);
  const p = Object.freeze({ motionLoad: 0.37, load: 0.6, carrying: { weight: 0.42 } });
  assert.equal(sackLoad(p), 0.37);
  assert.equal(carriedLoad(p), 0.79);
  assert.equal(sackLoad({ motionLoad: 0, load: 1 }), 0);
  assert.equal(carriedLoad({ load: 0.9, carrying: { weight: 0.7 } }), 1);
  assert.equal(sackLoad({ motionLoad: Infinity, load: NaN }), 0);
  const plan = thiefPlan({ transfer: -1, burden: NaN, track: 3, speed: 45 });
  assert.deepEqual([plan.transfer, plan.burden, plan.track, plan.speed], [0.5, 1, 1.24, undefined]);
});

test("new support is read after IK, with no startup, reset or warp prints", () => {
  const ground = createGround([]), pose = createPose(ground);
  const { contacts } = pose;
  const p = { x: 0, y: 0, z: 0, vx: 0, vz: -0.2, speed: 0.2, foot: 1, grounded: true, load: 0.65 };
  const frame = { player: p, eye: new Vector3(), head: new Quaternion(), yaw: 0, stride: 0 };
  const move = () => {
    frame.eye.set(p.x, p.y + 0.172, p.z);
    pose.update(1 / 60, frame);
    assert.equal(pose.contacts, contacts);
    frame.stride += 0.2 / 60;
    p.z -= 0.2 / 60;
    if (frame.stride >= 0.085) {
      p.foot *= -1;
      frame.stride = 0;
    }
  };
  const seen = [];
  for (let i = 0; i < 220; i++) {
    if (i === 67) pose.forget();
    if (i === 104) p.x += 2;
    if (i === 145) {
      p.y = 0.4;
      pose.useGround({ ground: () => 0.4 });
    }
    move();
    if ([0, 67, 104, 145].includes(i)) assert.equal(contacts.length, 0);
    for (const hit of contacts) {
      const f = pose.gait.feet.find(f => f.side === hit.side);
      assert.ok(!f.lifted && f.landed);
      assert.equal(hit.y, p.y);
      assert.equal(hit.x, f.contact.x);
      assert.equal(hit.z, f.contact.z);
      assert.equal(hit.load, p.load);
      assert.equal(hit.foot, hit.side < 0 ? "left" : "right");
      assert.equal(hit.id, seen.length + 1);
      assert.ok(hit.time > (seen.at(-1)?.time ?? 0));
      seen.push(hit);
    }
  }
  assert.ok(seen.length >= 7 && seen.some(hit => hit.y > 0.39));
  assert.equal(seen[0].y, 0);
});

test("equal travel with a full sack widens support and slows the transfer", async () => {
  const light = await read("prowl"), full = await read("loaded");
  for (const report of [light, full]) {
    check(report, [...bounds, ...seam, ...marks]);
    const { steady, events, instanceSteps, measures } = report;
    assert.equal(instanceSteps, events.length);
    assert.equal(measures.onBeat.min.value, 1);
    assert.ok(steady.hz > 2.3 && steady.hz < 2.6);
    assert.ok(steady.step > 0.083 && steady.step < 0.089);
    assert.ok(steady.stride > 0.165 && steady.stride < 0.178);
    assert.equal(steady.longestFlight, 0);
    assert.ok(steady.headRMS < steady.pelvisRMS);
    assert.ok(steady.yawCorrelation < -0.6);
  }
  assert.equal(full.distance, light.distance);
  assert.equal(full.noiseSteps, light.noiseSteps);
  assert.equal(full.steady.speed, light.steady.speed);
  assert.ok(full.steady.double > light.steady.double);
  assert.ok(full.measures.feetGapMM.p50 > light.measures.feetGapMM.p50);
  assert.ok(full.measures.spineSide.p50 > light.measures.spineSide.p50 + 0.6);
});

test("sneak, run and lateral reversal keep knee, ankle and sole support", async () => {
  for (const name of ["sneak", "scurry", "sidle", "change"]) {
    const report = await read(name, "jitter");
    check(report, [...bounds, ...marks]);
    if (report.steady) check(report, seam);
    if (name === "sneak") assert.equal(report.steady.longestFlight, 0);
    if (name === "scurry") assert.ok(report.steady.flight > 0.12 && report.steady.flight < 0.45);
  }
});

test("hold the log at the toe and lift both soles above the plank", async () => {
  const wall = await read("wall");
  check(wall, [...bounds, "boxDepth", "wallGap", "wallSlip"]);
  assert.ok(wall.measures.wallGap.n > 10);
  const plank = await read("plank", 120);
  check(plank, [...bounds, "boxDepth"]);
  const surface = createGround([{ min: [-0.2, 0, -0.4], max: [0.2, 0.13, -0.04473] }]);
  assert.equal(surface.face({ x: 0, z: 0 }, 0, 0, 0.13), 0.04473);
});
