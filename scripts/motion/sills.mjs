// Optional, read-only integration check. Give the path to a separate
// Small Hours checkout containing the two destinations if necessary.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PerspectiveCamera } from "three";
import assert from "node:assert/strict";
import { rigLoaders } from "./rigs.mjs";
import { length } from "./thief-check.mjs";
import { feetReader } from "./skin.js";

const source = pathToFileURL(resolve(process.argv[2] ?? ".", "src/adventures/index.js"));
const { createAdventure, destinations } = await import(source);
const { loadHands, loadFigure } = await rigLoaders();
const camera = new PerspectiveCamera(75, 1, 0.001, 10);
const hands = await loadHands(), figure = await loadFigure(hands);
const soles = feetReader(figure.object, ["skin"], length, true);
let lastID = 0;

for (const id of ["cellar", "attic"]) {
  const run = createAdventure({ id, seed: 18 });
  const { game, level } = run, p = game.player;
  const board = level.boxes.find(b => b.name === "landing");
  assert.ok(board, "Expected a landing at the crossing");
  const floor = (x, z) => x >= board.min[0] && x <= board.max[0] && z >= board.min[2] && z <= board.max[2] ? board.max[1] : 0;
  let eye = p.y + 0.172, on = 0, off = 0, gap = 0, depth = 0, slip = 0;
  // The same figure changes worlds. Only the measurement pins need
  // clearing between the unrelated sole samples.
  soles(0, false);
  soles(1, false);
  for (let i = 1; i <= 418; i++) {
    const input = { x: 0, z: i < 192 ? -1 : i >= 214 && i <= 397 ? 1 : 0, pitch: -0.1, yaw: 0 };
    run.update(1 / 60, input);
    eye += (p.y + 0.172 - eye) * 0.22;
    camera.position.set(p.x, eye, p.z);
    camera.rotation.set(input.pitch, input.yaw, 0, "YXZ");
    figure.update(1 / 60, camera, game, input);
    hands.object.updateMatrixWorld(true);
    if (i === 1) assert.equal(figure.contacts.length, 0);
    for (const hit of figure.contacts) {
      assert.ok(hit.id > lastID);
      lastID = hit.id;
      assert.equal(hit.y, floor(hit.x, hit.z));
      if (hit.y === board.max[1]) on++;
      else off++;
    }
    for (const [side, foot] of figure.gait.feet.entries()) {
      const sample = soles(side, !foot.lifted, floor);
      slip = Math.max(slip, sample.slip ?? 0);
      depth = Math.max(depth, -sample.gap);
      if (!foot.lifted) gap = Math.max(gap, sample.gap);
    }
  }
  const title = destinations.find(place => place.id === id).title;
  console.log(title, { on, off, depth, gap, slip });
  assert.ok(on > 0 && off > 0 && p.y === board.max[1]);
  assert.ok(depth < 0.005 && gap < 0.008 && slip < 0.006);
  run.dispose();
}
