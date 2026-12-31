import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure } from "../../src/adventures/index.js";
import { tucked } from "../../src/adventures/sack.js";
import { clearOfGoods, occupied, outline, supported } from "../../src/adventures/setdown.js";
import { traveller } from "./route.js";

const quick = { run: true };

function route(id = "cellar", progression = {}) {
  const events = [];
  const r = createAdventure({ id, seed: 137, progression, onEvent: (e) => events.push(e) });
  const t = traveller(r), g = r.game;
  const item = (cargo) => g.items.find((it) => it.cargo === cargo);
  const put = (cargo) => {
    const it = item(cargo);
    t.tick({ look: true, take: true, over: g.items.indexOf(it) });
    t.wait(1.86, { look: true });
    return it;
  };
  return { r, g, t, put, item, events };
}

function twoFinds({ t }) {
  t.go(.24, 2.14); t.press("wax");
  t.go(0, 2.124);
  t.go(-1.097, 1.04, quick); t.press("copper_wire");
  t.go(-.066, 2.22, quick);
  t.wait(.52, { yaw: 0, look: true });
}

test("two finds laid outside one open sack stay separate and within reach", () => {
  const r = route(), { t, g, put, events } = r;
  twoFinds(r);
  assert.equal(g.keep.open, 1);
  const wax = put("wax"), wire = put("copper_wire");
  for (const it of [wax, wire]) {
    assert.equal(it.bagged, false);
    assert.ok(supported(g, outline(it), it));
    assert.ok(clearOfGoods(g, it, outline(it), it));
    assert.ok(Math.abs(it.x - g.keep.laid.x) > .08);
  }
  assert.equal(events.filter((e) => e.type === "release").length, 2);
  t.wait(.45);
  t.press("wax"); t.press("copper_wire");
  t.go(0, 2.48); t.press("arch");
  assert.deepEqual(r.r.outcome.extracted.map((x) => x.itemId), ["wax", "copper_wire"]);
});

test("changing the piece under the spring changes the one saved in a loss", () => {
  const r = route("cellar", { equippedIds: ["false_bottom"] }), { t, g, put, item } = r;
  twoFinds(r);
  assert.equal(tucked(g), item("wax"));
  put("wax");
  assert.equal(tucked(g), item("copper_wire"));
  t.wait(.44);
  t.press("wax");
  assert.equal(tucked(g), item("copper_wire"));
  t.go(0, 1.18);
  t.wait(14);
  assert.equal(r.r.outcome.result, "caught");
  assert.equal(r.r.outcome.protectedId, item("copper_wire").id);
  assert.deepEqual(r.r.outcome.extracted.map((x) => x.itemId), ["copper_wire"]);
});

test("looking down picks up a find on the sill, looking into the arch takes him home", () => {
  const { r, t, g, put } = route();
  t.go(.24, 2.14); t.press("wax");
  t.go(0, 2.51);
  t.wait(.59, { yaw: 0, look: true });
  const wax = put("wax");
  t.wait(.52, { yaw: Math.PI, pitch: -.17 });
  assert.equal(g.intent.action, "return");
  t.aim(wax);
  assert.equal(g.intent.action, "take");
  t.press("wax");
  t.press("arch");
  assert.equal(r.outcome.extracted[0].itemId, "wax");
});

test("a loaded bag cannot open through the roof of the cable drum", () => {
  const { t, g, item, events } = route("cellar", { clues: ["tide_ring"] });
  t.go(0, .15); t.go(2.172, .15);
  t.go(2.172, .593, { low: true }); t.press("mirror_shard");
  t.go(2.172, .864, { low: true });
  assert.ok(g.body.roof);
  t.wait(.52, { low: true, look: true });
  assert.equal(g.keep.open, 0);
  assert.ok(item("mirror_shard").bagged);
  assert.equal(events.filter((e) => e.type === "release").length, 0);
});

test("a shelf must support the load, and a long find must clear the real wall", () => {
  const { g, item } = route();
  const shape = outline(item("loaf"));
  assert.ok(supported(g, shape, { x: 1.52, y: .48, z: .4 }));
  assert.ok(!supported(g, shape, { x: 1.70, y: .48, z: .4 }));
  const spoon = outline(item("silver_spoon"));
  assert.ok(supported(g, spoon, { x: 2.562, y: 0, z: -.62 }));
  assert.ok(!supported(g, spoon, { x: 2.618, y: 0, z: -.62 }));
});

function toss({ t }, yaw = 0, pitch = .15) {
  t.tick({ toss: true, yaw, pitch });
  t.wait(1.64, { yaw, pitch });
}

test("a crumb on connected ash calls the Hollow before he steps out of the light", () => {
  for (const cut of [false, true]) {
    const a = route("attic"), { t, g, events } = a;
    if (cut) { t.go(-.22, 2.018); t.press("iris"); t.go(0, 2.32); }
    toss(a);
    const landing = events.find((e) => e.type === "noise" && e.surface === "ash");
    assert.ok(landing && g.threat.ways.closest(landing, false));
    assert.equal(g.body.crumbs, 2);
    assert.equal(g.threat.connected, false);
    assert.equal(g.threat.active, !cut);
    assert.equal(g.threat.marking, !cut);
  }
});

test("make the pressure turn back with one crumb, then get out before the call dies", () => {
  const a = route("attic"), { t, g } = a;
  t.go(0, .93);
  for (let i = 0; i < 180 && g.threat.near > 1.1; i++) t.tick({});
  assert.ok(g.threat.active && !g.threat.strike && g.threat.near < 1.11);
  toss(a, 0, .03);
  t.wait(.91);
  assert.ok(g.threat.connected && g.threat.active && g.threat.head.z < .38);
  assert.ok(!g.threat.strike && !g.pinned);
  t.go(0, 2.11, quick);
  assert.ok(!g.threat.connected && g.body.hasSack);
});

test("an apple rolls on the ash, rebounds from the cheek, and is still a real meal", () => {
  const a = route("attic"), { t, g, item } = a;
  t.go(.11, 1.864); t.go(1.538, 1.775);
  t.go(1.637, .494); t.go(2.093, .494); t.press("apple");
  for (let i = 0; i < 3; i++) toss(a, Math.PI / 2, .121);
  const apple = item("apple"), shape = outline(apple);
  let left = false, right = false, rolls = 0;
  t.tick({ toss: true, yaw: Math.PI / 2, pitch: .19 });
  for (let i = 0; i < 280; i++) {
    t.tick({ yaw: Math.PI / 2, pitch: .19 });
    rolls += g.events.filter((e) => e.type === "roll").length;
    if (!apple.flying) continue;
    assert.equal(occupied(g, shape, apple.x, apple.y, apple.z), null);
    assert.ok(apple.y >= 0);
    if (apple.vx < 0) left = true;
    if (left && apple.vx > 0) right = true;
  }
  assert.ok(left && right && rolls > 1);
  assert.ok(!apple.flying && !apple.bagged && supported(g, shape, apple));
  t.go(apple.x + .11, apple.z); t.press("apple");
  assert.equal(g.player.purse.fresh, 2);
});

test("the spoon stays out of the sea, bounces under the band and releases one shared claim", () => {
  const a = route(), { t, g, events, item } = a;
  const peer = createAdventure({ id: "cellar", seed: 137, actorId: "other" });
  t.go(0, -1.51); t.go(-.066, -1.707);
  t.go(-1.475, -1.695); t.go(-1.659, -2.11); t.press("silver_spoon");
  assert.ok(peer.receive(events.find((e) => e.type === "loot")));
  for (let i = 0; i < 3; i++) toss(a, Math.PI, .08);
  const spoon = item("silver_spoon");
  toss(a, 0, .82);
  assert.equal(spoon.bagged, true);
  assert.ok(!events.find((e) => e.type === "release"));
  toss(a, Math.PI, -.25);
  t.wait(.62);
  assert.ok(!spoon.flying && !spoon.bagged && supported(g, outline(spoon), spoon));
  const back = events.filter((e) => e.type === "release");
  assert.equal(back.length, 1);
  assert.ok(peer.receive(back[0]));
  const other = peer.game.items.find((it) => it.id === spoon.id);
  assert.ok(!other.away && other.x === spoon.x && other.z === spoon.z);
  t.go(spoon.x, spoon.z - .114, quick); t.press("silver_spoon");
  assert.ok(spoon.bagged);
});
