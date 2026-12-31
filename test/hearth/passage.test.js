import assert from "node:assert/strict";
import test from "node:test";
import { passage } from "../../src/hearth/passage.js";
import { finishPacking, openTravelBag, benchFor } from "../../src/hearth/travel-bag.js";
import { Object3D } from "three";

test("one packing step per frame, with the measured objects still inside after the hand pass", () => {
  const wax = new Object3D(), key = new Object3D();
  const food = new Map([["wax", wax], ["key", key]]);
  const g = { player: { act: { kind: "out", item: { name: "key" } } } };
  let count = 0;
  const bag = { nest: new Object3D(), near: [wax, key], arrange() { count++; } };
  const root = { isScene: true }, kit = {}, site = () => ({}), fittings = () => {};
  const stash = { travelling(r, input, game, items, adapters) {
    assert.equal(game, g);
    assert.equal(items, food);
    assert.deepEqual(adapters, { site, kit, fittings });
    return bag;
  } };
  const pack = openTravelBag(kit, root, { stash }, g, food, fittings, site);
  assert.equal(benchFor(root), kit);
  const fitted = pack.contents;
  assert.equal(finishPacking(pack, g, food).contents, fitted);
  wax.position.set(.07, .16, -.11);
  wax.scale.setScalar(.38);
  pack.arrange(.05);
  wax.visible = false;
  wax.position.set(0, 0, 0);
  wax.scale.setScalar(1);
  key.position.y = .33;
  pack.contents();
  assert.ok(wax.visible && wax.scale.x === .38 && wax.position.y === .16);
  assert.equal(key.position.y, .33);
  pack.nest.visible = wax.visible = false;
  pack.arrange(.05);
  pack.contents();
  assert.equal(wax.visible, false);
  assert.equal(count, 2);
});

function setup() {
  let current, receipt = null, paid = 0;
  const bridge = {
    destinations: [{ id: "house" }, { id: "cellar" }, { id: "attic" }, { id: "unknown" }],
    standalone: true,
    enter(options) { current = options; return { id: options.id }; },
    leave() {
      current.onEvent({ type: "return", actorId: current.actorId, destination: current.id, seed: current.seed,
        outcome: { id: current.id, seed: current.seed, result: "retreat" } });
    },
  };
  const port = passage({ adventures: bridge });
  const ticket = { id: "cellar", seed: 7, token: "run", actorId: "b",
    progression: { storyRevision: 1, clues: ["sun_crumb"], soldIds: [], equippedIds: ["false_bottom"] } };
  const report = (value) => { receipt = value; paid++; };
  return {
    bridge, port, ticket, report,
    get current() { return current; },
    get receipt() { return receipt; },
    get paid() { return paid; },
  };
}
const stamp = { destination: "cellar", actorId: "b", seed: 7 };
const held = { id: "cellar:7:stem", itemId: "wax", quantity: 1 };
const outcome = { id: "cellar", seed: 7, result: "home", extracted: [held], clues: ["tide_ring"], food: 2 };

test("a solo cord follows the actual adventure clock and keeps its own pickups", () => {
  const s = setup(), observed = [], inputs = [], look = { yaw: 1 };
  let leaves = 0;
  const trip = s.port.enter(s.ticket, s.report, undefined, undefined, (game, dt) => observed.push([game, dt]));
  const run = Object.assign(trip.run, {
    game: {}, update(dt, input) { inputs.push([dt, input]); }, leave() { leaves++; },
  });
  s.current.drive({ run, paused: true, dt: .04, input: look });
  s.current.drive({ run, paused: false, dt: .03, input: look });
  assert.deepEqual(inputs, [[.03, look]]);
  assert.deepEqual(observed, [[run.game, .03]]);
  s.current.onEvent({ type: "loot", ...stamp, ...held });
  assert.equal(trip.picks.length, 1);
  s.port.leave();
  assert.equal(leaves, 1);
  assert.equal(s.paid, 1);
  assert.equal(s.receipt.result, "retreat");
});

test("the browser detects the optional bridge after startup and hands off one frozen departure", () => {
  const { port, ticket, bridge, report } = setup(), alone = passage({});
  assert.deepEqual(alone.routes(), ["house"]);
  assert.equal(alone.enter(ticket, report), null);
  assert.deepEqual(port.routes(), ["house", "cellar", "attic"]);
  assert.equal(bridge.standalone, false);
  const first = port.enter(ticket, report);
  assert.ok(first);
  assert.equal(port.enter(ticket, report), null);
  assert.equal(first.run.id, "cellar");
});

test("only matching local acquisitions still owned at return can enter one receipt", () => {
  const s = setup(), trip = s.port.enter(s.ticket, s.report), emit = s.current.onEvent;
  assert.deepEqual(s.current.progression, s.ticket.progression);
  emit({ type: "loot", ...stamp, ...held, actorId: "a" });
  emit({ type: "loot", ...stamp, ...held, destination: "attic" });
  emit({ type: "loot", ...stamp, ...held, seed: 8 });
  assert.equal(trip.picks.length, 0);
  emit({ type: "loot", ...stamp, ...held });
  emit({ type: "loot", ...stamp, ...held });
  assert.equal(trip.picks.length, 1);
  emit({ type: "release", ...stamp, ...held });
  assert.equal(trip.picks.length, 0);
  emit({ type: "outcome", ...stamp, outcome });
  assert.equal(s.paid, 0);
  emit({ type: "return", ...stamp, outcome });
  assert.deepEqual(s.receipt.goods, []);
  assert.deepEqual(s.receipt.clues, ["tide_ring"]);
  assert.equal(s.receipt.food, 2);
  s.port.enter({ ...s.ticket, token: "new" }, s.report);
  emit({ type: "return", ...stamp, outcome });
  assert.equal(s.paid, 1);
  s.current.onEvent({ type: "loot", ...stamp, ...held });
  s.current.onEvent({ type: "return", ...stamp, outcome });
  assert.equal(s.paid, 2);
  assert.deepEqual(s.receipt.goods, ["wax"]);
  assert.equal(s.receipt.token, "new");
});

test("a driven client takes world and clock from the relay and cannot pay itself, even on a forged return", () => {
  const s = setup(), drive = () => {}, world = { tick: 1240 };
  const trip = s.port.enter(s.ticket, s.report, drive, world);
  assert.equal(s.current.drive, drive);
  assert.equal(s.current.world, world);
  s.current.onEvent({ type: "loot", ...stamp, ...held });
  assert.equal(trip.picks.length, 0);
  s.current.onEvent({ type: "return", ...stamp, outcome });
  assert.equal(s.paid, 0);
  s.port.enter(s.ticket, s.report);
  s.port.leave(true);
  assert.equal(s.paid, 0);
  s.port.enter(s.ticket, s.report);
  s.port.leave();
  assert.equal(s.paid, 1);
  assert.equal(s.receipt.result, "retreat");
});
