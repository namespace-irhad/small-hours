import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure, destinations } from "../../src/adventures/index.js";
import { DAWN, RATE } from "../../src/adventures/measure.js";
import { traveller } from "./route.js";

const dash = { run: true }, low = { low: true };
const solo = (id, opts) => createAdventure({ id, seed: 137, ...opts });

test("the house stays a handoff and the wire ids are stable", () => {
  assert.deepEqual(destinations.map((d) => [d.id, d.title]), [
    ["house", "The House"], ["cellar", "The Standing Sea"], ["attic", "The Noon Foundry"],
  ]);
  const orig = solo("house");
  orig.update(600);
  assert.equal(orig.game, null);
  assert.equal(orig.outcome, null);
  orig.dispose();
  assert.throws(() => solo("other"), RangeError);
});

for (const id of ["cellar", "attic"]) {
  test(id + " · launch inputs are copied and repeatable, with independent worlds", () => {
    const state = { v: 1, nights: 2, clues: ["tide_ring"], food: 6 };
    const progression = { storyRevision: 3, clues: [], soldIds: ["brass_key"], equippedIds: ["spool"] };
    const a = solo(id, { state, progression }), b = solo(id, { state, progression });
    state.nights++;
    progression.clues.push("sun_crumb");
    progression.equippedIds.length = 0;
    assert.equal(a.state.nights, 2);
    assert.equal(a.game.progression.storyRevision, 3);
    assert.deepEqual(a.game.progression.clues, []);
    assert.equal(a.game.items.filter((i) => i.memory).length, 1);
    assert.deepEqual(a.game.progression.equippedIds, ["spool"]);
    assert.deepEqual(a.game.items, b.game.items);
    const c = solo(id, { seed: -1 });
    assert.equal(c.seed, 4294967295);
    assert.notEqual(c.game.items[0].id, a.game.items[0].id);
    a.update(1, { z: -1 });
    assert.notEqual(a.game.player.z, b.game.player.z);
    assert.ok(a.game.gear.has("spool"));
    assert.equal(b.game.tick, 0);
    a.level.shortcut.active = true;
    assert.equal(b.level.shortcut.active, false);
  });

  test(id + " · four frame rates and split frames agree at the same step", () => {
    function simulate(fps) {
      const events = [];
      const r = solo(id, { onEvent: (e) => events.push(e) });
      for (const [seconds, keys] of [[2, { z: -1 }], [1, { x: 1, low: true }], [2, { x: -1, z: 1 }]]) {
        for (let i = 0; i < fps * seconds; i++) r.update(1 / fps, keys);
      }
      return { events, player: r.game.player, body: r.game.body, snapshot: r.snapshot() };
    }
    const ref = simulate(120);
    for (const fps of [20, 30, 60, 144]) assert.deepEqual(simulate(fps), ref);
  });

  test(id + " · time is finite, a night lasts ten minutes and only ends once", () => {
    const events = [], a = solo(id, { onEvent: (e) => events.push(e) });
    a.update(NaN);
    a.update(Infinity);
    a.update(-2);
    assert.equal(a.game.tick, 0);
    a.update(600 - 1 / RATE);
    assert.equal(a.game.tick, DAWN - 1);
    assert.equal(a.outcome, null);
    a.update(1 / RATE);
    a.update(2.5, { take: true });
    a.leave();
    assert.deepEqual(events.map((e) => e.type), ["start", "outcome"]);
    assert.equal(a.game.tick, DAWN);
    assert.equal(a.outcome.result, "dawn");
    assert.deepEqual(a.outcome.clues, []);
    assert.equal(a.returned, true);
    const fake = a.outcome;
    fake.extracted.push({ id: "mine" });
    assert.equal(a.outcome.extracted.length, 0);
  });

  test(id + " · dispose before departure, no synthetic night or peer effects", () => {
    const events = [];
    const a = solo(id, { onEvent: (e) => events.push(e) });
    a.dispose();
    a.dispose();
    a.leave();
    a.update(1, { z: -1 });
    assert.equal(a.receive({ destination: id, seed: 137, actorId: "p", tick: 1, type: "shortcut", name: "gangway" }), false);
    assert.equal(a.game.tick, 0);
    assert.equal(a.outcome, null);
    assert.deepEqual(events.map((e) => e.type), ["start"]);
  });

  test(id + " · turning round empty forfeits the trip", () => {
    const a = solo(id);
    const { go, press } = traveller(a);
    go(0, 2.51);
    press("arch");
    assert.equal(a.outcome.result, "retreat");
    assert.deepEqual(a.outcome.extracted, []);
  });
}

test("The Standing Sea · take and carry a ring and wax through the arch", () => {
  const events = [], a = solo("cellar", { onEvent: (e) => events.push(e) });
  const { go, press } = traveller(a);
  go(0.24, 2.14);
  press("wax");
  go(0, 1.7);
  go(0, -1.51);
  assert.equal(a.game.player.y, 0.326);
  press("tide_ring");
  assert.equal(a.game.changed, true);
  assert.deepEqual(a.state.clues, []);
  go(0.24, -1.55);
  press("sluice");
  assert.equal(a.game.open("sluice"), true);
  go(0, -1.5);
  go(0, 2.505, dash);
  press("arch");
  const out = a.outcome;
  assert.equal(out.result, "home");
  assert.deepEqual(out.clues, ["tide_ring"]);
  assert.deepEqual(out.extracted, [{ id: "cellar:137:stem", itemId: "wax", quantity: 1 }]);
  assert.deepEqual(out.state.clues, ["tide_ring"]);
  assert.equal(events.filter((e) => e.type === "clue").length, 1);
  assert.equal(events.filter((e) => e.type === "outcome").length, 1);
  const next = solo("cellar", { state: out.state });
  assert.ok(next.game.items.every((i) => i.cargo !== "tide_ring"));
  assert.equal(next.game.changed, false);
  assert.equal(next.game.open("sluice"), false);
  assert.equal(next.game.player.bag.length, 0);
  assert.equal(next.state.nights, 1);
});

test("The Standing Sea · bread, crawl under the keel and follow the rail home instead", () => {
  const a = solo("cellar"), { go, press } = traveller(a);
  go(0, 1.18);
  go(-0.59, 0.82);
  go(-0.61, 0.61);
  press("crust");
  go(-0.9, 0.15);
  go(-1.35, 0.03);
  go(-1.35, -0.26, low);
  assert.ok(a.game.body.roof);
  assert.ok(a.game.body.low > 0.9);
  press("red_thread");
  go(-1.35, 0.16, low);
  go(-2.153, 0.16);
  go(-2.153, 2.48);
  press("west");
  assert.equal(a.outcome.food, 1);
  assert.equal(a.outcome.state.food, 1);
  assert.equal(a.outcome.extracted[0].itemId, "red_thread");
  assert.deepEqual(a.outcome.clues, []);
});

test("The Noon Foundry · the working shutter buys a crossing and a lamp cuts both feeds on return", () => {
  const a = solo("attic"), { go, press } = traveller(a);
  go(-0.22, 2.018);
  press("iris");
  go(0, 1.87);
  go(0, -1.849);
  assert.equal(a.game.player.y, 0.495);
  go(1.16, -1.766);
  assert.equal(a.game.player.y, 0.839);
  press("sun_crumb");
  assert.ok(a.game.changed);
  go(0, -1.831);
  go(-0.31, -1.56);
  press("wick");
  go(0, -1.52);
  assert.ok(!a.game.threat.ways.closest({ x: 0, y: 0, z: 0 }));
  go(0, 2.51, dash);
  press("arch");
  assert.equal(a.outcome.result, "home");
  assert.deepEqual(a.outcome.clues, ["sun_crumb"]);
  assert.deepEqual(a.outcome.extracted, []);
});

test("The Noon Foundry · steal the light, reach the mirror and retreat down the outer course", () => {
  const a = solo("attic"), { go, press } = traveller(a);
  go(-0.22, 2.018); press("iris");
  go(0, 1.87); go(0, -1.849); go(1.16, -1.766);
  press("sun_crumb");
  go(1.26, -1.274); press("mirror_shard");
  go(2.49, -1.14); go(2.4, -0.67); go(1.65, -0.6);
  go(1.65, 0.81, dash); go(1.65, 1.92, dash);
  go(2.47, 1.944); press("slag");
  assert.deepEqual(a.outcome.clues, ["sun_crumb"]);
  assert.deepEqual(a.outcome.extracted.map((i) => i.itemId), ["mirror_shard"]);
});

test("The Noon Foundry · an ordinary meal for an early exit", () => {
  const a = solo("attic"), { go, press } = traveller(a);
  go(-0.19, 1.93); go(-0.7, 1.78); go(-0.81, 1.575); press("wax");
  go(-0.863, 1.421); press("cheese");
  go(-0.75, 1.78); go(0, 2.54); press("arch");
  assert.equal(a.outcome.food, 4);
  assert.equal(a.outcome.state.food, 4);
  assert.deepEqual(a.outcome.clues, []);
  assert.equal(a.outcome.extracted[0].itemId, "wax");
});
