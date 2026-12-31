// A numerically repeatable probe on the actual cloth and skin. Use house.py,
// route.py and company.cjs for the real Playwright entry points. The poses
// here set the initial location and purse, they are not a record of a play.
import { section } from "./section.js";
import { strict as assert } from "node:assert";
import { Vector3 } from "three";
import { nodeAssets } from "./node-assets.mjs";
import { dress } from "./hauls.js";
import { contact } from "./contact.js";
import { containment } from "./containment.js";
nodeAssets();
const { rig } = await import("./rig.js");
const { min, max, round, hypot, PI } = Math;
const mm = value => round(value * 1e5) / 100;
const deg = value => round(value * 18000 / PI) / 100;
const cases = {
  rug: {}, low: { low: true }, walk: { walk: true, z: 2.48 },
  wall: { wall: true, z: 2.245, load: "snug" },
  reverse: { wall: true, yaw: -.1, z: 2.245, load: "table" },
  table: { load: "table", bench: true }, crouch: { low: true, load: "snug", bench: true },
  stop: { cut: .263 }, fish: { load: "long", bench: true }, hall: { load: "market", bench: true },
};
async function rehearse(hz, name, aspect) {
  const { low, wall, bench, walk, cut, load, z = 2.735, yaw = bench ? -.0008 : .1 } = cases[name];
  const actor = await rig(), { game, stash, camera, hands, figure, input } = actor;
  const p = game.player, pitch = bench ? -.2405 : -.07;
  const scan = contact(hands), leaks = containment(actor);
  const panel = section(hands.object.getObjectByName("sack"), "sack");
  const c = camera.position.clone(), q = camera.quaternion.clone(), target = new Vector3(), v = new Vector3();
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  dress(game, load);
  Object.assign(p, bench ? { x: -1.179759, y: .82, z: .29383 } : { z });
  const result = { hz, name, aspect, run: {}, hold: {} };
  const run = result.run, hold = result.hold;
  const high = (field, n) => { run[field] = max(n, run[field] ?? -Infinity); };
  const dt = 1 / hz, lead = round(.65 * hz), open = round((cut ?? (walk ? 2.85 : .84)) * hz);
  let steady = false;
  for (let j = -lead; j < open + round(.65 * hz); j++) {
    const look = j >= 0 && j < open;
    actor.step(dt, { yaw, pitch, low: !!low, look, z: walk && j > -3 && look ? -1 : 0 });
    if (j === -1) {
      const { min, deep, wrist, elbow, sideways } = scan("L", 1, true);
      result.tape = { min, deep, wrist, elbow, sideways };
    }
    if (j >= 0) {
      high("cameraStepMM", mm(c.distanceTo(camera.position)));
      high("turnStepDeg", deg(q.angleTo(camera.quaternion)));
      high("hipOffsetMM", mm(hypot(figure.at.hips.x - p.x, figure.at.hips.z - p.z)));
      high("headToNeckMM", mm(figure.at.head.distanceTo(figure.at.neck)));
    }
    c.copy(camera.position);
    q.copy(camera.quaternion);
    const u = game.keep.open;
    if (!u) continue;
    assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
    assert.equal(input.yaw, yaw);
    assert.equal(input.pitch, pitch);
    const frame = stash.inspection, body = hands.state().body;
    for (const k of [-1, 1]) {
      const joint = hands.bones[k > 0 ? "arm1_R" : "arm1_L"];
      v.set(k * .0235, -.039, .009).add(hands.tuck).applyMatrix4(body);
      high("shoulderShiftMM", mm(v.distanceTo(joint)));
    }
    if (wall || walk) {
      for (let i = 0; i < panel.count; i++) high("beyondWallMM", mm(max(0, 2.2 - panel.getZ(i))));
    }
    if (u > .8) {
      const lost = p.bag.filter(it => !actor.food.get(it.name)?.visible);
      high("lost", lost.length);
    }
    const step = j % max(1, round(hz / 30)) === 0;
    if (load && step && (u < 1 || !steady)) for (const probe of leaks(9)) {
      high("protrusionMM", probe.worst);
      high("unmeasuredSamples", probe.missing);
    }
    if (u === 1 && !steady && j >= round(.68 * hz)) {
      steady = true;
      hold.eye = mm(c.y - p.y);
      hold.rim = [];
      for (let i = 0; i < 96; i++) {
        v.fromBufferAttribute(panel, i).project(camera);
        hold.rim.push([v.x, v.y]);
      }
      hold.rim = [0, 1].map(i => {
        const a = hold.rim.map(row => row[i]);
        return [min(...a), max(...a)].map(x => round(1e3 * x) / 1e3);
      });
      target.copy(frame.centre).setY(frame.centre.y + .089 - frame.drop).project(camera);
      hold.aimOffset = [target.x, target.y].map(x => round(1000 * x) / 1000);
      for (const side of ["L", "R"]) {
        const { min, deep, wrist, elbow, sideways, flexion } = scan(side);
        const { gap, penetration } = scan.wall(side);
        hold[side] = { min, deep, wrist, elbow, sideways, flexion, gap, penetration };
      }
    }
  }
  assert.equal(stash.open, 0);
  assert.equal(input.yaw, yaw);
  assert.equal(input.pitch, pitch);
  if (!cut) assert.ok(steady, name + " did not reach a full spread");
  result.end = { items: p.bag.map(o => o.name), yaw, pitch, z: p.z };
  return result;
}
// Contact tolerances exceed the sampling error but are well below one
// finger width. Maxima during transfer are printed separately from the
// steady clasp. Only the latter is supposed to stay on the binding.
function verify({ name, run, hold, hz }) {
  assert.ok(run.cameraStepMM * hz < 600, name + " camera jump");
  assert.ok(run.turnStepDeg * hz < 480, name + " turn discontinuity");
  assert.equal(run.lost ?? 0, 0, name + " lost a packed item");
  assert.ok((run.beyondWallMM ?? 0) < .5, name + " crossed the wall");
  assert.ok((run.protrusionMM ?? 0) <= .5, name + " found cargo outside the panel");
  if (!hold.L) return;
  for (const side of ["L", "R"]) {
    const h = hold[side], key = name + " " + side;
    assert.ok(h.elbow > 5 && h.elbow < 155, key + " locked elbow");
    assert.ok(Math.abs(h.sideways) < 22 && Math.abs(h.flexion) < 30, key + " spread wrist");
    assert.equal(h.deep, 0, key + " deep binding penetration");
    assert.ok(h.min.slice(2).every(x => Math.abs(x) < .5), key + " loose fingers");
    assert.ok(h.gap[0] < .4, key + " loose thumb");
    assert.ok(max(...h.penetration) < .35, key + " through the cloth");
  }
  assert.ok(hold.rim.flat().every(x => Math.abs(x) < 1), name + " lost the opening");
  assert.ok(hypot(...hold.aimOffset) < .065, name + " missed centre");
}
const [rates = "60", names = "rug,table,wall,low,walk", ratio = "16/9"] = process.argv.slice(2);
for (const name of names.split(",")) {
  assert.ok(Object.hasOwn(cases, name), name);
  for (const hz of rates.split(",").map(Number)) {
    assert.ok([30, 60, 120].includes(hz));
    for (const aspect of ratio.split(",")) {
      const [w, h] = aspect.split("/").map(Number);
      assert.ok(w > 0 && h > 0);
      const record = await rehearse(hz, name, w / h);
      console.log(JSON.stringify(record));
      verify(record);
    }
  }
}
