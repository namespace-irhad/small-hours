import assert from "node:assert/strict";
import test from "node:test";
import { createAdventure } from "../../src/adventures/index.js";
import { shadowWays } from "../../src/adventures/shadows.js";
import { DELAY, WARNING, HEAVY } from "../../src/adventures/trace.js";
import { RATE, STEP, flat, here, pt } from "../../src/adventures/measure.js";
import { traveller } from "./route.js";

function start(id, ...equippedIds) {
  return createAdventure({ id, seed: 137, progression: { equippedIds } });
}
const dash = { run: true };

test("the Trace is dormant on the landing and crystals precede its exact path", () => {
  const a = start("cellar"), g = a.game, history = [];
  a.update(12);
  assert.equal(g.threat.active, false);
  assert.equal(g.threat.marks.length, 0);
  let first, warning, armed, tracked = 0;
  for (let i = 0; i < 13 * RATE; i++) {
    a.update(STEP, { z: -1, yaw: Math.sin(i * 0.0031) * 0.11 });
    history.push(here(g.player));
    const t = g.threat;
    if (t.marking) first ??= i;
    if (t.warning) {
      warning ??= i;
      assert.deepEqual(t.next, history[i - DELAY + WARNING]);
    }
    if (t.active) {
      armed ??= i;
      assert.deepEqual(t.head, history[i - DELAY]);
      tracked++;
    }
  }
  assert.ok(tracked >= 300);
  assert.equal(armed - first, DELAY);
  assert.equal(armed - warning, WARNING);
  assert.equal(g.slipped, false);
});

test("doubling back through the split rips the sack off, crossing the rail avoids it", () => {
  const a = start("cellar"), b = start("cellar"), t = traveller(a), s = traveller(b);
  t.go(0, -0.76); t.go(0, 1.05);
  assert.equal(a.game.slipped, true);
  assert.equal(a.game.body.hasSack, false);
  s.go(0, 0.66); s.go(-0.37, 0.233); s.go(-0.84, 0.154);
  assert.equal(b.game.threat.active, false);
  assert.equal(b.game.threat.warning, false);
  assert.equal(b.game.threat.marks.length, 0);
  s.wait(8);
  assert.equal(b.game.space.surface(b.game.player), "rail");
  assert.equal(b.game.slipped, false);
  assert.equal(b.game.threat.active, false);
});

test("the second tread sounds at the original footprint, 6.5 seconds later", () => {
  const a = start("cellar"), g = a.game, steps = new Map();
  let echoed = 0;
  for (let i = 0; i < 14 * RATE; i++) {
    a.update(STEP, { z: -1 });
    for (const e of g.events) {
      if (e.type === "step" && e.surface === "brine") steps.set(g.tick, here(e));
      if (e.type === "retread") {
        assert.deepEqual(here(e), steps.get(g.tick - DELAY));
        echoed++;
      }
    }
  }
  assert.ok(echoed > 5);
});

test("a stolen ring also breaks the dry salt underfoot, a light passage leaves no prints", () => {
  const light = start("cellar"), heavy = start("cellar");
  const a = traveller(light), b = traveller(heavy);
  for (const t of [a, b]) {
    t.go(0, -1.51);
    if (t === b) t.press("tide_ring");
    t.go(0.258, -1.51); t.go(0.23, -0.8);
    t.go(0.822, -0.78); t.go(0.924, -0.492);
  }
  assert.ok(heavy.game.player.load >= HEAVY);
  assert.equal(heavy.game.space.surface(heavy.game.player), "crust");
  assert.equal(light.game.threat.marking, false);
  assert.equal(heavy.game.threat.broke, true);
  assert.equal(heavy.game.threat.marking, true);
});

test("when caught even a protected sack cannot take home a memory", () => {
  const a = start("cellar", "false_bottom"), t = traveller(a);
  t.go(0.24, 2.14); t.press("wax"); t.go(0, 1.7); t.go(0, -1.51); t.press("tide_ring");
  t.go(0, -0.48);
  t.wait(14);
  assert.equal(a.outcome.result, "caught");
  assert.deepEqual(a.outcome.clues, []);
  assert.deepEqual(a.state.clues, []);
  assert.equal(a.outcome.food, 0);
  assert.deepEqual(a.outcome.extracted, [{ id: "cellar:137:stem", itemId: "wax", quantity: 1 }]);
  assert.equal(a.outcome.protectedId, a.outcome.extracted[0].id);
  const retry = createAdventure({ id: "cellar", seed: 137, state: a.state });
  assert.ok(retry.game.items.find((it) => it.cargo === "tide_ring"));
});

test("recover the torn sack and leave instead of waiting for a second strike", () => {
  const a = start("cellar"), t = traveller(a);
  t.go(0.24, 2.14); t.press("wax");
  t.go(0, 1.7); t.go(0, 1.18);
  t.wait(7);
  assert.equal(a.game.body.hasSack, false);
  assert.ok(a.game.body.inside > 0);
  assert.equal(a.game.player.load, 0);
  t.press("lift");
  t.go(0, 2.5, dash); t.press("arch");
  assert.equal(a.outcome.result, "home");
  assert.equal(a.outcome.extracted[0].itemId, "wax");
});

test("a wash removes the old trail. A clean crossing does not reactivate it when it drains", () => {
  const a = start("cellar"), t = traveller(a);
  t.go(0, -1.51);
  t.go(0.25, -1.56);
  assert.ok(a.game.threat.marks.length > 0);
  t.press("sluice");
  assert.equal(a.game.threat.marks.length, 0);
  t.go(0, -1.51);
  t.go(0, 1.92, dash);
  t.wait(8);
  assert.equal(a.game.open("sluice"), false);
  assert.equal(a.game.slipped, false);
});

test("the last bit of dry ground near a cut can be dark but disconnected", () => {
  const ways = shadowWays(), at = pt(0, 0, 0.81);
  assert.ok(ways.closest(at));
  assert.equal(ways.closest(pt(0, 0.165, 0.81)), null);
  ways.change(false, true, false);
  assert.equal(ways.closest(at), null);
  assert.ok(ways.closest(at, false));
  ways.change(true, true, false);
  assert.ok(ways.closest(at));
  ways.change(true, false, true);
  assert.equal(ways.closest(at), null);
  assert.ok(ways.closest(pt(-1.72, 0, 0.6)));
});

test("the Hollow turns at a junction and cannot cut across a bright corner", () => {
  const w = shadowWays(), dest = w.closest(pt(0, 0, 1.12)), head = w.origin();
  assert.ok(Math.abs(w.advance(head, dest) - 2.62) < 1e-6);
  for (let i = 0; i < 300; i++) {
    const was = here(head);
    w.advance(head, dest, 0.01);
    assert.ok(flat(was, head) <= 0.010001);
    assert.ok(Math.abs(head.x) < 1e-6 || Math.abs(head.z - 0.22) < 1e-6);
    assert.ok(w.closest(head));
  }
  assert.ok(flat(head, dest) < 0.001);
  w.change(false, true, false);
  assert.equal(w.advance(w.origin(), dest, 1), Infinity);
});

test("unbroken shadows give warning, commit a dent and finally pin the thief", () => {
  const r = start("attic"), g = r.game;
  let first, draw, slam, corner = false;
  for (let k = 0; k < 14 * RATE; k++) {
    r.update(STEP, { z: -1 });
    if (g.pinned) assert.equal(g.threat.strike, null, "still holding down the first sack");
    for (const e of g.events) {
      if (e.type === "press") first ??= k;
      if (e.type === "draw") draw ??= k;
      if (e.type === "slam") slam ??= k;
      if (e.type === "dent") corner ||= Math.abs(e.x) < 0.01 && e.z > 0.22;
    }
  }
  assert.ok(corner, "the marks should follow the bend");
  assert.ok(draw - first > 2 * RATE);
  assert.ok(slam - draw >= 0.5 * RATE);
  assert.equal(r.outcome.result, "caught");
  assert.deepEqual(r.outcome.extracted, []);
});

test("hold E to abandon a pinned sack and sprint back to light", () => {
  const r = start("attic"), t = traveller(r);
  for (let k = 0; k < 12 * RATE && !r.game.pinned; k++) r.update(STEP, { z: -1 });
  assert.ok(r.game.pinned);
  t.wait(0.33, { hold: true });
  assert.equal(r.game.body.hasSack, false);
  assert.equal(r.game.pinned, 0);
  t.go(0, 2.52, dash);
  assert.equal(r.game.threat.connected, false);
  t.press("arch");
  assert.equal(r.outcome.result, "retreat");
});

test("a tightly gripped spool opens a physical elevated crossing on each trip", () => {
  for (const id of ["cellar", "attic"]) {
    const r = start(id, "spool"), t = traveller(r), g = r.game;
    const v = id === "cellar" ? [-0.345, 0.14] : [0.47, 1.52];
    const foot = () => g.space.ground(v[0], 1, v[1]);
    const before = foot();
    if (id === "cellar") {
      t.go(0, -1.51); t.press("tide_ring"); t.go(-0.243, -1.55); t.press("gangway"); t.go(-0.345, -1.48);
    } else {
      t.go(-0.22, 2.018); t.press("iris"); t.go(0, 1.87); t.go(0, -1.849);
      t.go(1.16, -1.766); t.press("sun_crumb"); t.go(0.57, -1.7); t.press("gangway"); t.go(0.47, -1.51);
    }
    assert.ok(foot() > before);
    t.go(...v);
    assert.equal(g.player.y, foot());
    assert.equal(g.space.surface(g.player), "cloth");
    t.go(v[0], id === "cellar" ? 1.6 : 2.04, dash);
    t.go(0, 2.51, dash); t.press("arch");
    assert.equal(r.outcome.result, "home");
    assert.deepEqual(r.outcome.clues, [r.level.memory]);
  }
});
