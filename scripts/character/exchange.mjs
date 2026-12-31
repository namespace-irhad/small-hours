// Inspect the whole packed -> carried -> dropped sequence on the game rig.
// The tests initialise the table directly. route.py gets there by climbing.
import { strict as assert } from "node:assert";
import { Vector3 } from "three";
import { nodeAssets } from "./node-assets.mjs";
import { dress, loads } from "./hauls.js";
import { shapeOf } from "../../src/hands/grip.js";
import { wrists } from "./wrists.js";
import { contact } from "./contact.js";
nodeAssets();
const { rig } = await import("./rig.js");
const { min, max, round, abs, hypot } = Math;
const mm = v => round(v * 1e5) / 100;
const precise = v => round(v * 1e3) / 1e3;

// Keep contiguous readings on both sides of the rule cutoffs. Sample
// every Nth vertex of each ordered skin. A stride of 1 uses the full hand.
async function lift(hz, label, stride, frames) {
  const [load, task] = label.split(":");
  const actor = await rig(), { game, stash, hands, camera, food, input } = actor;
  const p = game.player, scan = contact(hands);
  const sleeve = process.argv.includes("--cuffs") && wrists(hands);
  if (!Object.hasOwn(loads, load)) loads[load] = [load];
  dress(game, load);
  Object.assign(p, { x: -1.179759, y: .82, z: .29383 });
  const yaw = -.0008, pitch = -.2405, dt = 1 / hz, wish = { yaw, pitch, low: task === "low" };
  for (let i = 0; i < round(.38 * hz); i++) actor.step(dt, wish);
  wish.look = true;
  for (let i = 0; i < round(.8 * hz); i++) actor.step(dt, wish);
  assert.equal(stash.open, 1);
  const name = stash.over;
  assert.ok(name, "The pointer cannot see anything in " + label);
  const m = food.get(name), shape = shapeOf(m);
  const pos = new Vector3(), was = shape.mid.clone().multiplyScalar(m.scale.x).applyQuaternion(m.quaternion).add(m.position);
  const cameraPos = camera.position.clone(), eye = new Vector3(), joint = new Vector3();
  const start = p.bag.map(i => i.name);
  const results = { hz, label, name, stride, start, action: {}, L: {}, R: {} };
  const high = (o, key, v, t) => {
    const k = o[key];
    if (!k || k[0] < v) o[key] = [v, precise(t)];
  };
  const run = results.action;
  actor.step(dt, { take: true });
  assert.equal(p.act?.kind, "out");
  const broad = stash.out.both;
  results.fitted = !!stash.out.purchase;
  let n = 0, previous = 0;
  while (p.act?.kind === "out") {
    const t = p.act.t;
    assert.ok(t > previous || !previous);
    assert.ok(++n < hz * 2);
    assert.ok(m.visible, "Lost " + name + " at " + t);
    // Only transforms and action time are interpolated. Ownership changes
    // on the 120 Hz rule tick, up to one tick ahead of the drawn action.
    const bagged = p.bag.some(item => item.name === name);
    if (!bagged) run.pulledAt ??= precise(t);
    if (abs(t - .3) > 1.001 / (120 * p.act.time)) assert.equal(bagged, t < .3);
    assert.equal(input.yaw, yaw);
    assert.equal(input.pitch, pitch);
    assert.equal(hands.state().plan, null, "A second grip planner is active");
    pos.copy(shape.mid).multiplyScalar(m.scale.x).applyQuaternion(m.quaternion).add(m.position);
    eye.copy(pos).applyMatrix4(camera.matrixWorldInverse);
    if (t < .45) assert.ok(eye.z < -camera.near);
    high(run, "pieceSpeed", precise(pos.distanceTo(was) / dt), t);
    high(run, "eyeStep", mm(camera.position.distanceTo(cameraPos)), t);
    high(run, "scale", precise(m.scale.x), t);
    cameraPos.copy(camera.position);
    was.copy(pos);
    const row = { t: precise(t), scale: precise(m.scale.x), y: mm(pos.y - p.y) };
    if (t >= .2 && t <= .87) {
      row.roll = scan.binding(m, shape);
      if (row.roll.at != null) high(run, "rollOverlap", -row.roll.mm, t);
    }
    for (const [side, k] of [["L", -1], ["R", 1]]) {
      const hand = results[side], active = broad || k > 0;
      const { wrist, sideways, elbow } = scan(side, 35);
      const cuff = scan.cuff(side, max(1, round(stride / 2)));
      joint.set(k * .0235, -.039, .009).add(hands.tuck).applyMatrix4(hands.state().body);
      high(hand, "shoulderMM", mm(hands.bones["arm1_" + side].distanceTo(joint)), t);
      high(hand, "wrist", wrist, t);
      high(hand, "side", abs(sideways), t);
      high(hand, "elbow", elbow, t);
      high(hand, "cuffOverlap", -cuff.mm, t);
      if (sleeve) {
        const edge = sleeve(side);
        high(hand, "skinThroughSleeve", -edge.mm, t);
        high(hand, "bare", edge.lost, t);
        row["cuff" + side] = edge;
      }
      // The released piece can pass close to the other wrist too.
      if (t >= .075 && t <= .86) {
        const { gap, deep, total } = scan.piece(side, m, shape, stride);
        const depth = max(0, -min(...gap));
        const view = scan.frame(side, camera, stride);
        row[side] = { wrist, sideways, elbow, cuff, gap, view };
        if (active && t <= .63) high(hand, "screen", max(view.maxX, view.maxY, -view.minY), t);
        high(hand, "depthMM", depth, t);
        high(hand, "insidePct", precise(100 * deep / total), t);
        if (active && t >= .212 && t < .385) {
          high(hand, "thumbGap", abs(gap[1]), t);
          high(hand, "indexGap", abs(gap[2]), t);
          high(hand, "nearestFinger", min(...gap.slice(2).map(abs)), t);
        }
      }
    }
    if (frames) console.error(JSON.stringify(row));
    const cancel = task === "cancel" && t > .218;
    actor.step(dt, { look: !(task === "close" && t > .176), run: cancel, z: cancel ? -1 : 0 });
    previous = t;
  }
  const cancelled = task === "cancel";
  results.end = p.bag.map(o => o.name);
  assert.deepEqual(results.end.sort(), start.filter(key => cancelled || key !== name).sort());
  if (!cancelled) {
    const item = game.items.find(i => i.name === name);
    assert.ok(!item.inHand && !item.bagged);
    assert.equal(m.scale.x, 1);
    run.restMM = mm(hypot(m.position.x - item.x, m.position.y - item.y, m.position.z - item.z));
  }
  return results;
}
for (const hz of (process.argv[2] ?? "60").split(",").map(Number)) {
  for (const label of (process.argv[3] ?? "table").split(",")) {
    const result = await lift(hz, label, +(process.argv[4] ?? 11), process.argv.includes("--frames"));
    console.log(JSON.stringify(result));
  }
}
