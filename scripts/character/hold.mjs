// One visit to the actual hand rig. The renderer is covered by route.py.
// No manual bone posing. Sample contact after the end of every update.
import assert from "node:assert/strict";
import { nodeAssets } from "./node-assets.mjs";
import { dress } from "./hauls.js";
import { contact } from "./contact.js";

nodeAssets();
const { rig } = await import("./rig.js");
const hz = +(process.argv[2] ?? 60), load = process.argv[3] ?? "empty";
const t = await rig();
const check = contact(t.hands);
dress(t.game, load);
const wait = Math.round(hz / 3);
for (let i = 0; i <= wait + Math.round(.7 * hz); i++) t.step(1 / hz, { look: i >= wait });
assert.equal(t.game.keep.open, 1);
for (const side of ["L", "R"]) {
  const hold = check(side);
  const panel = check.wall(side);
  console.log(JSON.stringify({ hz, load, side, hold, panel }));
  assert.equal(hold.deep, 0, "skin crosses the central half mm of the binding");
  assert.ok(hold.min.slice(2).every(x => Math.abs(x) < .45), "a finger misses the roll");
  assert.ok(panel.gap[0] < .35, "the thumb misses the cloth");
  assert.ok(Math.max(...panel.penetration) < .25, "a digit crosses the bearing patch");
  assert.ok(Math.abs(hold.sideways) <= 20 && Math.abs(hold.flexion) <= 30, "wrist angle");
  assert.ok(hold.elbow > 16 && hold.elbow < 145, "elbow lock");
}
