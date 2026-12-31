// Two independent runs. All communication in these tests is JSON messages,
// never shared references, and only the v1 bridge's world event types.
import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure } from "../../src/adventures/index.js";
import { traveller } from "./route.js";

const packet = (x) => JSON.parse(JSON.stringify(x));
const party = (actorId, opts = {}) => {
  const messages = [], run = createAdventure({ id: "cellar", seed: 33, actorId, onEvent: (e) => messages.push(packet(e)), ...opts });
  return { run, g: run.game, t: traveller(run), messages };
};
const takeWax = (a) => { a.t.go(0.24, 2.14); a.t.press("wax"); };
const arch = (a) => { a.t.go(0, 2.51); a.t.press("arch"); };
const wax = (a) => a.g.items.find((i) => i.cargo === "wax");
const find = (a, type) => a.messages.find((e) => e.type === type);

test("each physical pickup has one owner and a duplicate packet has no effect", () => {
  const a = party("one"), b = party("two");
  takeWax(a);
  const event = find(a, "loot");
  assert.equal(event.id, "cellar:33:stem");
  assert.equal(event.itemId, "wax");
  assert.equal(event.quantity, 1);
  assert.ok(b.run.receive(event));
  assert.equal(b.run.receive(event), false);
  assert.equal(b.run.receive({ ...event, type: "outcome" }), false);
  assert.ok(wax(b).away);
  assert.equal(b.g.player.bag.length, 0);
  assert.deepEqual(b.messages.map((e) => e.type), ["start"]);
  arch(a);
  arch(b);
  assert.equal(a.run.outcome.extracted.length, 1);
  assert.equal(b.run.outcome.extracted.length, 0);
});

test("simultaneous takes resolve by actor even with opposite delivery order", () => {
  const a = party("aa"), b = party("bb");
  takeWax(a); takeWax(b);
  assert.equal(find(a, "loot").tick, find(b, "loot").tick);
  assert.equal(a.run.receive(find(b, "loot")), false);
  assert.equal(b.run.receive(find(a, "loot")), true);
  assert.equal(b.g.player.purse.filled, 0);
  assert.equal(b.g.player.load, 0);
  arch(b); arch(a);
  assert.deepEqual(b.run.outcome.extracted, []);
  assert.equal(a.run.outcome.extracted[0].itemId, "wax");
});

test("an item taken out of the sack returns to a real surface for the other thief", () => {
  const a = party("left"), b = party("right");
  takeWax(a);
  assert.ok(b.run.receive(find(a, "loot")));
  a.t.wait(0.5, { look: true });
  a.t.tick({ look: true, over: a.g.items.indexOf(wax(a)), take: true });
  a.t.wait(1.6, { look: true });
  a.t.wait(0.5);
  const e = find(a, "release");
  assert.equal(e.id, "cellar:33:stem");
  assert.equal(a.g.player.bag.length, 0);
  assert.ok(b.run.receive(e));
  assert.equal(wax(b).away, false);
  assert.equal(wax(b).x, e.at.x);
  assert.equal(wax(b).y, b.g.space.ground(e.at.x, e.at.y, e.at.z));
  assert.equal(b.run.receive(find(a, "loot")), false);
  b.t.wait(6);
  b.t.go(e.at.x, e.at.z + 0.09);
  b.t.press("wax");
  const next = find(b, "loot");
  assert.equal(next.id, e.id);
  assert.ok(a.run.receive(next));
  assert.equal(wax(a).away, true);
});

test("the world snapshot restores the owner's claim and keeps the visitor's pockets empty", () => {
  const a = party("owner");
  takeWax(a);
  const world = packet(a.run.snapshot());
  const same = party("owner", { world }), other = party("guest", { world });
  assert.equal(same.g.tick, a.g.tick);
  assert.equal(other.g.tick, a.g.tick);
  assert.equal(same.g.player.bag[0].cargo, "wax");
  assert.equal(other.g.player.bag.length, 0);
  assert.equal(wax(other).away, true);
  assert.deepEqual(other.run.snapshot().events, world.events);
  assert.equal(same.messages.filter((e) => e.type === "loot").length, 0);
  for (const bad of [{ ...world, seed: 45 }, { ...world, destination: "attic" }, { ...world, storyRevision: 7 }]) {
    assert.equal(party("owner", { world: bad }).g.player.bag.length, 0);
  }
});

test("a friend can keep the shutter open, including across a reconnect", () => {
  const a = party("holder", { id: "attic" }), b = party("cross", { id: "attic" });
  a.t.go(-0.22, 2.018);
  a.t.press("iris");
  a.t.wait(20, { hold: true });
  const pulls = a.messages.filter((e) => e.type === "seam");
  assert.equal(pulls.length, 2);
  b.t.wait(a.g.tick / 120);
  for (const msg of pulls) b.run.receive(msg);
  assert.ok(a.g.open("iris") && b.g.open("iris"));
  const visitor = party("third", { id: "attic", world: packet(b.run.snapshot()) });
  assert.equal(visitor.g.until("iris"), a.g.until("iris"));
  visitor.t.go(0, 0.45);
  assert.equal(visitor.g.threat.connected, false);
  assert.equal(visitor.messages.filter((e) => e.type === "seam").length, 0);
});

test("a shared wash and spool cross the wire without granting gear, coin or a clue", () => {
  const host = { storyRevision: 11, clues: [], soldIds: ["brass_key"] };
  const personal = { equippedIds: [], coins: 3, soldIds: [] };
  const a = party("host", { progression: { ...host, equippedIds: ["spool"] } });
  const b = party("guest", { progression: { ...host, equippedIds: personal.equippedIds } });
  a.t.go(0, -1.51); a.t.press("tide_ring");
  a.t.go(-0.243, -1.55); a.t.press("gangway");
  a.t.go(0.24, -1.55); a.t.press("sluice");
  b.t.wait(a.g.tick / 120);
  for (const msg of a.messages) b.run.receive(packet(msg));
  assert.ok(b.g.open("sluice"));
  assert.equal(b.g.changed, true);
  assert.equal(b.g.level.shortcut.active, true);
  assert.equal(b.g.gear.size, 0);
  assert.deepEqual(b.run.state.clues, []);
  assert.deepEqual(b.g.progression.soldIds, ["brass_key"]);
  assert.deepEqual(personal, { equippedIds: [], coins: 3, soldIds: [] });
  b.t.wait(1.4);
  const world = b.run.snapshot();
  const c = party("guest", { progression: host, world: packet(world) });
  assert.equal(c.g.changed, true);
  assert.equal(c.g.level.shortcut.active, true);
  assert.ok(c.g.open("sluice"));
  assert.equal(c.g.threat.washAt, a.g.threat.washAt);
  assert.ok(c.g.tick - c.g.threat.washAt >= 168);
  assert.deepEqual(c.g.events, [], "do not replay an old mechanism on reconnect");
  assert.deepEqual(c.run.state.clues, []);
  assert.equal(c.g.items.filter((it) => it.cargo === "tide_ring").length, 1);
});

test("a foreign seed, an invented pickup or altered story cannot award a find", () => {
  const a = party("a"), b = party("b");
  takeWax(a);
  const e = find(a, "loot");
  for (const bad of [null, {}, { ...e, seed: 1 }, { ...e, type: "clue" }, { ...e, itemId: "mirror_shard" },
    { ...e, type: "outcome" }, { ...e, id: "wrong" }, { ...e, quantity: 9 }, { ...e, tick: NaN },
    { ...e, destination: "attic" }, { ...e, actorId: "b" }, { ...e, type: "seam", name: "coins", closed: false },
    { ...e, type: "noise", x: 0, y: 1, z: Infinity, loud: 1 }]) assert.equal(b.run.receive(bad), false);
  assert.equal(wax(b).away, false);
  assert.deepEqual(b.run.snapshot().events, []);
  assert.equal(b.g.player.bag.length, 0);
});

test("the bridge can return as the original actor, even without any shared changes", () => {
  const a = party("host.G1:85"), b = party("!");
  assert.equal(a.run.actorId, "host.G1:85");
  assert.equal(b.run.actorId, "solo");
  for (const p of [a, b]) {
    p.run.leave();
    assert.deepEqual(p.run.snapshot().events, []);
    assert.equal(find(p, "outcome").actorId, p.run.actorId);
  }
});

test("a peer sound arriving between frames is heard on the next frame only", () => {
  const a = party("caller"), b = party("listener");
  a.t.go(0, 1.55, { run: true });
  const e = find(a, "noise");
  assert.ok(e.loud > 0.2);
  assert.equal(b.run.receive(e), true);
  b.t.tick();
  const heard = b.g.events.find((e) => e.type === "other");
  assert.equal(heard.loud, e.loud);
  assert.equal(heard.z, e.z);
  b.t.tick();
  assert.equal(b.g.events.find((e) => e.type === "other"), undefined);
  assert.ok(!find(b, "noise"));
});

test("a partner uncovers the iron beneath another thief already in the water", () => {
  const a = party("carrier"), b = party("waiting");
  for (const c of [a, b]) c.t.go(0, -1.51);
  b.t.go(-.077, -1.698); b.t.go(-1.471, -1.699);
  const surface = () => b.g.space.surface(b.g.player);
  assert.equal(surface(), "brine");
  assert.ok(b.g.threat.marking && b.g.threat.marks.length > 5);
  a.run.update((b.g.tick - a.g.tick) / 120);
  a.t.press("tide_ring");
  b.run.update((a.g.tick - b.g.tick) / 120);
  const e = find(a, "seam");
  assert.equal(e.name, "theft");
  assert.ok(b.run.receive(e));
  assert.equal(b.g.changedAt, e.tick);
  assert.equal(surface(), "brine");
  b.t.wait(2.43);
  assert.equal(surface(), "rail");
  assert.equal(b.g.threat.marking, false);
  assert.equal(b.g.threat.marks.length, 0);
  b.t.wait(7);
  assert.equal(b.g.slipped, false);
  assert.deepEqual(b.g.player.bag, []);
});
