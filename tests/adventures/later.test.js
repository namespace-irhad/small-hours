// Follow-up visits start with a frozen host story. No local debug grants or
// position changes. Deliver the first ring and the sun by their normal routes.
import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure } from "../../src/adventures/index.js";
import { RATE, STEP, flat } from "../../src/adventures/measure.js";
import { traveller } from "./route.js";

const seed = 137, low = { low: true }, dash = { run: true };

test("the delivered ring opens the real bore of the drum, with salvage under the wire", () => {
  const first = createAdventure({ id: "cellar", seed });
  const { x, z } = first.level.drum;
  const a = traveller(first);
  a.go(0, -1.51); a.press("tide_ring");
  assert.ok(first.game.space.hit(x, 0, z, .11));
  assert.equal(first.game.items.some((it) => it.cargo === "mirror_shard"), false);
  a.go(.24, -1.55); a.press("sluice"); a.go(0, -1.51);
  a.go(0, 2.51, dash); a.press("arch");
  assert.deepEqual(first.outcome.clues, ["tide_ring"]);

  const again = createAdventure({ id: "cellar", seed, state: first.outcome.state });
  const g = again.game, b = traveller(again);
  assert.ok(g.level.drum.open);
  assert.ok(g.space.hit(x, 0, z, .2));
  assert.equal(g.space.hit(x, 0, z, .11), null);
  assert.ok(g.space.hit(x + .113, 0, z, .11));
  b.go(0, .15); b.go(x, .15); b.go(x, .593, low);
  assert.ok(g.body.roof && g.body.low > .94);
  assert.ok(g.threat.marking);
  b.press("mirror_shard");
  b.go(x, 1.487, low);
  assert.equal(g.body.roof, false);
  assert.equal(g.slipped, false);
  b.go(x, 2.313); b.go(0, 2.314); b.go(0, 2.51); b.press("arch");
  assert.deepEqual(again.outcome.extracted, [{ id: "cellar:137:silvering", itemId: "mirror_shard", quantity: 1 }]);
  assert.deepEqual(again.outcome.clues, []);
  assert.deepEqual(again.outcome.state.clues, ["tide_ring"]);
});

test("the missing sunlight leaves a way over the first shadow and a second approach for the Hollow", () => {
  const first = createAdventure({ id: "attic", seed }), a = traveller(first);
  a.go(-.22, 2.018); a.press("iris");
  a.go(0, 1.87); a.go(0, -1.849); a.go(1.16, -1.766); a.press("sun_crumb");
  assert.equal(first.game.space.ground(-1.21, 1, .23), 0);
  a.go(0, -1.826); a.go(-.298, -1.62); a.press("wick");
  a.go(0, -1.558); a.go(0, 2.5, dash); a.press("arch");
  assert.deepEqual(first.outcome.clues, ["sun_crumb"]);
  const again = createAdventure({ id: "attic", seed, state: first.outcome.state });
  const g = again.game, b = traveller(again);
  assert.ok(g.changed && g.level.cooled);
  assert.equal(g.space.ground(-1.21, 1, .23), .57);
  assert.equal(g.space.ground(-1.21, .39, .23), 0);
  b.go(-.22, 2.018); b.press("iris");
  assert.ok(g.threat.ways.closest({ x: 0, y: 0, z: .2 }));
  b.go(-.712, 1.803); b.go(-.91, 1.552);
  b.go(-1.211, 1.559); b.go(-1.208, 1.088); b.go(-1.21, .237);
  assert.equal(g.player.y, .57);
  assert.equal(g.threat.connected, false);
  b.go(-1.21, -.154); b.go(-.788, -.164); b.press("egg");
  b.go(-1.218, -.157); b.go(-1.211, 1.564);
  b.go(-.83, 1.561); b.go(-.709, 1.821); b.go(0, 2.52); b.press("arch");
  assert.equal(again.outcome.food, 3);
  assert.deepEqual(again.outcome.clues, []);
  assert.equal(again.outcome.state.nights, 2);
});

test("the committed blow leaves time to react and hit a sprint from rest", () => {
  const r = createAdventure({ id: "attic", seed }), g = r.game, t = traveller(r);
  t.go(0, .91);
  for (let i = 0; i < 10 * RATE && !g.threat.strike; i++) r.update(STEP);
  const aim = g.threat.strike;
  assert.ok(aim);
  t.wait(.25);
  t.go(0, 1.98, dash);
  assert.equal(g.pinned, 0);
  assert.equal(g.slipped, false);
  assert.ok(g.threat.dents.some((d) => d.deep && flat(d, aim) < 1e-5));
  assert.equal(g.threat.connected, false);
});

test("a friend's shutter can extinguish the blow while it is being raised", () => {
  const r = createAdventure({ id: "attic", seed, actorId: "crossing" });
  const other = createAdventure({
    id: "attic", seed, actorId: "winch", onEvent: (e) => { if (e.type === "seam") r.receive(e); },
  });
  const g = r.game, t = traveller(r), b = traveller(other);
  b.go(-.22, 2.018);
  t.go(0, .91);
  for (let i = 0; i < 10 * RATE && !g.threat.strike; i++) r.update(STEP);
  assert.ok(g.threat.strike);
  other.update((g.tick - other.game.tick) / RATE);
  b.press("iris"); r.update(.1);
  assert.ok(g.events.some((e) => e.type === "snuff"));
  assert.equal(g.threat.strike, null);
  t.wait(3);
  assert.equal(g.pinned, 0);
  assert.equal(g.threat.connected, false);
});
