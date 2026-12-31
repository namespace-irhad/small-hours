import assert from "node:assert/strict";
import test from "node:test";
import { STEP, THIEF, clamp } from "../../src/adventures/measure.js";
import { RISER } from "../../src/adventures/space.js";
import { createAdventure } from "../../src/adventures/index.js";
import { traveller } from "./route.js";

const start = (id, options = {}) => createAdventure({ id, seed: 137, actorId: "cross", ...options });
const pull = (run) => run.receive({ type: "shortcut", name: "gangway", destination: run.id,
  seed: run.seed, actorId: "holder", tick: run.game.tick });

// Sample the edge immediately inside and outside the whole support disc,
// including a heel still touching after the centre has left a ledge.
function cuts(a, b, axis) {
  const values = new Set();
  for (const rect of [a, b]) {
    for (const x of [rect.min[axis], rect.max[axis], (rect.min[axis] + rect.max[axis]) / 2]) {
      for (const d of [0, 0.013, -0.013, THIEF.radius, -THIEF.radius]) {
        for (const sign of [-1, 1]) values.add(x + d + sign * 0.00001);
      }
    }
  }
  return [...values];
}

for (const id of ["cellar", "attic"]) {
  test(id + " · a friend's spool cannot put a platform through an occupied ledge", () => {
    const off = start(id), on = start(id);
    assert.equal(pull(on), true);
    const spans = on.level.boxes.filter((b) => ["line", "riser"].includes(b.kind));
    assert.ok(spans.length > 0 && spans.every((b) => b.active));
    const a = off.game.space, b = on.game.space;
    let tested = 0;
    const ground = { min: [-2.65, -0.01, -2.7], max: [2.65, 0, 2.7], active: true };
    for (const platform of [ground, ...off.level.boxes]) for (const span of spans) {
      if (!platform.active || platform.surface === "none") continue;
      const y = platform.max[1];
      const distant = (axis) => Math.max(span.min[axis] - platform.max[axis], platform.min[axis] - span.max[axis]) > 0.1;
      if (distant(0) || distant(2)) continue;
      const xs = cuts(platform, span, 0), zs = cuts(platform, span, 2);
      for (const x of xs) for (const z of zs) {
        if (a.ground(x, y, z, THIEF.radius) !== y) continue;
        for (const h of [THIEF.height, 0.11]) {
          if (a.hit(x, y, z, h)) continue;
          const overlap = b.hit(x, y, z, h);
          if (overlap) assert.fail([platform.name, x, y, z, h, overlap.name].join(" "));
          tested++;
        }
      }
    }
    assert.ok(tested > 100, "the occupied side of the crossing was not exercised");
  });

  test(id + " · the handles and the metal under them occupy the same spot", () => {
    const r = start(id), g = r.game;
    for (const c of r.level.controls) {
      assert.ok(c.y - c.base < THIEF.eye && c.y - c.base > 0.021);
      assert.equal(g.space.hit(c.x, c.base, c.z, THIEF.height)?.name, c.name + "-stem");
    }
    const c = r.level.controls.find((i) => i.action === "tie");
    assert.ok(pull(r));
    assert.equal(g.space.hit(c.x, c.base, c.z, THIEF.height), null);
  });

  test(id + " · the rig can sample these feet, steps and unfurled cloth in X,Z,Y order", () => {
    const r = start(id), { footing, level } = r.game;
    const { x, y, z } = level.start;
    assert.equal(footing.ground(x, z, y), y);
    const step = level.boxes.find((b) => b.name === "first-tread");
    const sx = (step.min[0] + step.max[0]) / 2, sz = step.max[2] - 0.054;
    assert.equal(footing.ground(sx, sz, 0), null);
    assert.equal(footing.ground(sx, sz, step.max[1]), step.max[1]);
    const north = id === "cellar";
    const from = { x: sx, z: north ? step.min[2] - 0.082 : step.max[2] + 0.082 };
    const face = footing.face(from, north ? Math.PI : 0, 0, step.max[1]);
    assert.ok(Math.abs(face - 0.082) < 0.0021);
    const tie = level.controls.find((c) => c.action === "tie");
    assert.equal(footing.ground(tie.x, tie.z, tie.base), null);
    const { min, max } = level.shortcut, mid = (min[0] + max[0]) / 2;
    assert.equal(footing.ground(mid, 0, max[1]), 0);
    assert.ok(pull(r));
    assert.equal(footing.ground(tie.x, tie.z, tie.base), tie.base);
    assert.equal(footing.ground(mid, 0, max[1]), max[1]);
    assert.equal(footing.ground(mid, 0, 0), 0);
  });

  test(id + " · the cloth waits for a partner to finish falling through its path", () => {
    const r = start(id), g = r.game, p = g.player, t = traveller(r);
    if (id === "cellar") {
      t.go(0, -1.51);
      t.go(-0.38, -1.488);
    } else {
      t.go(-0.22, 2.018);
      t.press("iris");
      t.go(0, 1.87);
      t.go(0, -1.849);
      t.go(0.488, -1.488);
    }
    const lip = p.y;
    let tied = 0, ready = 0;
    for (let i = 0; i < 155; i++) {
      r.update(STEP, { z: 1, yaw: 0, run: true });
      if (!tied && !p.grounded && p.y < lip - 0.045) {
        assert.ok(pull(r));
        assert.equal(pull(r), false);
        assert.ok(!g.level.shortcut.active);
        const resumed = start(id, { world: r.snapshot() });
        assert.ok(resumed.level.shortcut.active, "the order was shared immediately");
        tied = i;
      }
      assert.equal(g.space.hit(p.x, p.y, p.z, THIEF.height), null);
      if (g.level.shortcut.active && !ready) ready = i;
    }
    assert.ok(tied > 0 && ready > tied && (ready - tied) * STEP < 0.2);
    assert.ok(p.grounded);
    assert.equal(p.y, 0);
  });

  test(id + " · every pickup rests on an accessible surface, including seed variations", () => {
    for (const seed of [0, 5, 42, 137, 2093, 4294967295]) {
      const r = start(id, { seed });
      for (const it of r.game.items) {
        const { x, y, z } = it;
        const ground = r.game.space.ground(x, y + 0.002, z);
        assert.ok(Math.abs(ground - y) < 0.001, it.id + " is unsupported");
        const clip = r.game.space.hit(x, y, z, it.size[1], 0.009, 0.001);
        assert.ok(!clip, it.id + " inside " + clip?.name);
      }
    }
  });
}

test("The Noon Foundry · open a line above a partner, cross the terrace and climb down", () => {
  const r = start("attic"), { go } = traveller(r), g = r.game;
  go(0, 2.1);
  go(0.76, 2.013);
  go(1.13, 1.66);
  go(1.13, 0.937);
  go(0.493, 0.93);
  assert.equal(g.player.y, 0.385);
  assert.ok(pull(r));
  assert.ok(g.space.roof(g.player) > THIEF.height);
  go(1.13, 0.997);
  go(1.138, 1.36);
  go(1.136, 1.741);
  assert.equal(g.player.y, 0);
  assert.ok(!g.slipped && !g.pinned);
});

test("The Standing Sea · the high way carries the ring and food, even with the wheel untouched", () => {
  const baskets = new Set();
  for (const seed of [0, 137]) {
    const r = start("cellar", { seed }), g = r.game, { go, press } = traveller(r);
    go(0, -1.51);
    press("tide_ring");
    go(0.29, -1.53);
    go(0.91, -1.62);
    go(1.478, -1.644);
    const pear = g.items.find((i) => i.cargo === "pear");
    baskets.add(pear.z);
    go(1.468, pear.z - 0.105);
    assert.equal(g.player.y, 0.48);
    assert.ok(!g.threat.marking);
    press("pear");
    go(1.48, 2.22);
    go(1.26, 2.319);
    go(0, 2.514);
    press("arch");
    assert.equal(g.until("sluice"), -1);
    assert.equal(r.outcome.food, 3);
    assert.deepEqual(r.outcome.clues, ["tide_ring"]);
    assert.equal(g.slipped, false);
  }
  assert.equal(baskets.size, 2);
});

test("The Standing Sea · a heel hanging over the slab leaves no floating tracks", () => {
  const r = start("cellar"), g = r.game, p = g.player, t = traveller(r);
  t.go(0, -1.51);
  t.go(0, -2.111, { stop: 0.005 });
  assert.equal(g.level.floor(p.x, p.z), "brine");
  assert.equal(g.space.ground(p.x, p.y, p.z), 0);
  assert.equal(g.space.ground(p.x, p.y, p.z, THIEF.radius), 0.326);
  assert.equal(g.space.surface(p), "stone");
  t.wait(7);
  assert.equal(g.threat.marking, false);
  assert.equal(g.slipped, false);
  assert.equal(g.space.surface({ x: -0.317, y: 0, z: 0.157 }), "brine");
  t.go(0, -2.28);
  assert.equal(p.y, 0);
  assert.equal(g.threat.marking, true);
});

test("A diagonal climb cannot go through the next tread between samples", () => {
  const { space } = start("cellar").game;
  const a = { x: 1.755052, y: 0, z: -1.535431 };
  const to = { x: 1.675772, y: 0.16, z: -1.582108 };
  for (let k = 0; k <= 5; k++) {
    const x = a.x + (to.x - a.x) * k / 5, z = a.z + (to.z - a.z) * k / 5;
    assert.equal(space.hit(x, to.y, z, THIEF.height), null);
  }
  assert.equal(space.climb(a, to), false);
  assert.equal(space.climb({ ...a, z: -1.576 }, to), true);
});

test("A diagonal approach at the shutter glides round the post without cutting its corner", () => {
  const r = start("attic"), g = r.game, p = g.player;
  const stand = r.level.boxes.find((b) => b.name === "iris-stand");
  let closest = Infinity;
  const t = traveller(r, (dt, keys) => {
    r.update(dt, keys);
    const gap = Math.hypot(p.x - clamp(p.x, stand.min[0], stand.max[0]),
      p.z - clamp(p.z, stand.min[2], stand.max[2]));
    // Once round the corner he can clamber onto the low wooden stand.
    // The stem must still keep his torso off the metal spindle.
    if (p.y + RISER < stand.max[1]) {
      closest = Math.min(gap, closest);
      assert.ok(gap >= THIEF.radius - 1e-7);
    }
    assert.ok(!g.space.hit(p.x, p.y, p.z, THIEF.height));
    assert.ok(p.speed <= 0.21 + 1e-6);
  });
  t.go(-0.19, 1.93);
  t.go(-0.7, 1.78);
  assert.ok(closest < THIEF.radius + 0.001);
});

test("The Noon Foundry · the ash chute clears a crouched thief, then rejoins the live fork", () => {
  const r = start("attic"), g = r.game, t = traveller(r);
  const sill = g.level.boxes.find((b) => b.name === "ash-chute");
  assert.equal(g.space.hit(2.56, 0, -.08, THIEF.height), sill);
  assert.equal(g.space.hit(2.56, 0, -.08, .11), null);
  const apple = g.items.find((i) => i.cargo === "apple");
  assert.equal(g.threat.ways.closest(apple), null);
  t.go(-.22, 2.018); t.press("iris");
  t.go(0, 1.87); t.go(0, -1.849); t.go(1.16, -1.766);
  t.press("sun_crumb");
  assert.ok(g.threat.ways.closest(apple));
  t.go(1.265, -1.275); t.press("mirror_shard");
  t.go(2.468, -1.196); t.go(2.468, .563);
  assert.equal(g.threat.connected, true);
  t.go(2.307, .541); t.press("apple");
  t.go(1.73, .71, { run: true }); t.go(1.739, 1.839, { run: true });
  t.go(2.475, 1.923); t.press("slag");
  assert.deepEqual(r.outcome.loot, ["sun_crumb", "mirror_shard", "apple"]);
  assert.equal(r.outcome.food, 2);
  assert.equal(g.slipped, false);
});
