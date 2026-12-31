import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure } from "../../src/adventures/index.js";
import { shadowWays } from "../../src/adventures/shadows.js";
import { reach } from "../../src/adventures/view/impression.js";
import { RATE, flat, pt } from "../../src/adventures/measure.js";
import { traveller } from "./route.js";

test("daylight stops a blow even if the long way round is still open", () => {
  const w = shadowWays(), a = pt(-.979,0,.22), b = pt(-.798,0,.22);
  w.change(true,false,false);
  assert.ok(w.spans(a,b));
  w.change(true,true,false);
  assert.ok(w.closest(a) && w.closest(b));
  assert.ok(w.advance(w.closest(a), w.closest(b)) > 2);
  assert.ok(flat(a,b) < .194);
  assert.equal(w.spans(a,b),false);
  assert.equal(w.spans(b,a),false);
  assert.ok(Math.abs(a.x + w.reach(a,b) * (b.x - a.x) + .95) < 1e-6);
});

test("the lip of the committed mark stops at the foot of the stair", () => {
  const r = createAdventure({ id: "attic", seed: 137 });
  const g = r.game, aim = pt(.135,0,-.652), radius = g.threat.radius;
  const north = reach(g, aim, 0, -radius);
  assert.ok(Math.abs(radius * north - .131) < .001);
  assert.equal(reach(g, aim, 0, radius),1);
  r.dispose();
});

// Collect every last space by foot. Crawl under one cheek, climb onto
// the other, cross the dropped shutter and go through the cold flue.
function loadUp(t, g) {
  const { go, press } = t;
  const low = { low: true };
  go(.766, 1.72);
  go(.766, .926, low);
  press("red_thread");
  go(.766, 1.66, low);
  go(1.126, 1.66);
  go(1.126, .796);
  go(1.126, .444);
  go(1.126, .111);
  go(.871, .08);
  press("copper_wire");
  go(1.126, .091);
  go(1.126, .446);
  go(1.126, .898);
  go(1.126, 2.14);
  go(-.846, 2.14);
  go(-.844, 1.511); press("wax");
  go(-.872, 1.41); press("cheese");
  go(-.896, 1.563);
  go(-1.21, 1.564);
  go(-1.21, .237);
  go(-1.21, -.154);
  go(-.788, -.164); press("egg");
  go(-1.21, -.151);
  go(-1.429, -.151);
  go(-1.429, -1.25, { run: true });
  go(-1.515, -1.849);
  go(-1.034, -1.87); press("silver_spoon");
  go(0, -1.886);
  go(1.22, -1.886);
  go(1.238, -1.241); press("mirror_shard");
  go(2.384, -1.171);
  go(2.54, -1.034);
  go(2.546, -.762);
  go(2.546, .303, low);
  go(2.29, .302, low);
  const fruit = g.items.find((i) => i.cargo === "apple");
  go(fruit.x,.397); press("apple");
  go(2.174,.49);
}

test("a full sack, felt and a crouching start leave a fair dash along the live shadow", () => {
  const r = createAdventure({ id: "attic", seed: 137,
    progression: { clues: ["sun_crumb"], equippedIds: ["felt_wraps"] } });
  const g = r.game, h = g.threat, t = traveller(r);
  loadUp(t, g);
  assert.equal(g.player.purse.filled,1);
  assert.equal(g.player.bag.length,8);
  assert.ok(g.player.load > 1.16);
  let scrape;
  for (let i = 0; i < 1500 && !h.strike; i++) {
    t.tick({ low: true, yaw: Math.PI / 2, pitch: -.35 });
    if (h.warning) scrape ??= g.tick;
  }
  const a = h.strike;
  assert.ok(a && a.tick - scrape > .35 * RATE);
  assert.equal(g.body.low,1);
  t.wait(.25, { low: true });
  while (h.strike && g.tick <= a.impact) t.tick({ z: -1, run: true, yaw: Math.PI / 2 });
  assert.equal(g.pinned,0);
  assert.ok(h.connected);
  assert.ok(flat(a,g.player) >= h.radius);
  assert.ok(h.dents.some((d) => d.deep && flat(d,a) < 1e-5));
  t.go(1.903,.495);
  t.go(1.903,1.703,{ run: true });
  t.go(1.952,1.91);
  t.go(2.481,1.94);
  t.press("slag");
  assert.equal(r.outcome.food,9);
  assert.equal(r.outcome.extracted.length,5);
  assert.deepEqual(r.outcome.clues,[]);
  r.dispose();
});
