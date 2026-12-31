// Optional. Run in the disposable three-track checkout described in the notes.
// Exercise Adventures' real maps, stepper and event exchange by movement only.
import assert from "node:assert/strict";
import test from "node:test";
import { Room } from "../../server/room.js";
import { loadAdventures } from "../../server/crossing.js";
import { showCrossing } from "../../src/hearth/crossing-view.js";
import { STATIONS } from "../../src/hearth/den.js";
import { available, newProfile, publicHome, transact } from "../../src/hearth/ledger.js";
import { createAdventure } from "../../src/adventures/index.js";
import { traveller } from "../../tests/adventures/route.js";

const adventures = await loadAdventures();
const dash = { run: true };
function use(profile, action) {
  const result = transact(profile, { revision: profile.revision, ...action });
  assert.ok(result.ok, result.why);
  return result.profile;
}

function group(home = newProfile(), guest = newProfile()) {
  const room = new Room("CANDLE", { home: publicHome(home) }, adventures);
  function steps(n) { for (let i = 0; i < n; i++) room.tick(); }
  function open(op, profile, previous) {
    let sequence = 0, yaw = 0, pitch = -0.08;
    const c = {
      writable: () => true,
      send(msg) {
        switch (msg.type) {
          case "welcome": c.secret = msg.secret; c.id = msg.id; break;
          case "start":
            c.ticket = msg.ticket;
            c.mirror = createAdventure({ ...c.ticket, world: msg.world });
            c.world = msg.world;
            break;
          case "room": c.room = structuredClone(msg); break;
          case "slip": c.receipt = msg.receipt; break;
          case "frame":
            c.frame = JSON.parse(JSON.stringify(msg));
            if (msg.token) {
              const self = c.frame.bodies.find((body) => body.id === c.id);
              showCrossing(c.mirror.game, self.view);
            }
            break;
        }
      },
      close() { c.detach(); },
      get seat() { return room.members.get(c.id); },
      get run() { return c.seat.actor.sim; },
      choose(id) {
        c.receipt = null;
        const [x, , z] = STATIONS[id], p = c.seat.pose;
        c.receive({ type: "touch", object: id, aim: { yaw: Math.atan2(p.x - x, p.z - z) } });
      },
      input(fields = {}) {
        yaw = fields.yaw ?? yaw;
        pitch = fields.pitch ?? pitch;
        c.receive({ type: "input", token: c.ticket.token, seq: ++sequence, wish: { ...fields, yaw, pitch } });
      },
      travel(together) {
        return traveller(c.run, (dt, fields) => {
          c.input(fields);
          together?.input(fields);
          steps(Math.round(dt * 120));
        });
      },
      ack() { c.receive({ type: "ack", token: c.receipt.token }); },
      reconnect() { c.detach(); return open("resume", profile, c); },
      sync() {
        room.frame(c.seat);
        const { player: p, threat: t, tick } = c.run.game, m = c.mirror.game;
        assert.equal(m.tick, tick);
        assert.ok(Math.hypot(p.x - m.player.x, p.y - m.player.y, p.z - m.player.z) < 0.00002);
        assert.deepEqual(m.player.bag.map((x) => x.id), p.bag.map((x) => x.id));
        assert.equal(m.threat.active, t.active);
        assert.equal(m.threat.marks?.length, t.marks?.length);
        assert.ok(Math.hypot(m.threat.head.x - t.head.x, m.threat.head.z - t.head.z) < 0.00002);
        assert.equal(m.changed, c.run.game.changed);
      },
    };
    const error = room.connect(c, {
      op, secret: previous?.secret, routes: ["house", "cellar", "attic"],
      equippedIds: profile.equippedIds, home: publicHome(profile),
    });
    assert.equal(error, null);
    return c;
  }
  const a = open("host", home), b = open("join", guest);
  const go = (id, first = a, second = b) => {
    first.choose(id);
    second.choose(id);
    steps(162);
    assert.equal(room.run.id, id);
    assert.equal(first.ticket.token, second.ticket.token);
    assert.ok(Math.abs(first.run.game.player.x - second.run.game.player.x) >= .12);
  };
  return { a, b, room, steps, go };
}

test("a thimble at either arch is one native sound from the signalling thief", () => {
  for (const id of ["cellar", "attic"]) {
    const { a, b, go, steps } = group();
    go(id);
    const p = b.run.game.player;
    b.receive({ type: "tap", token: b.ticket.token, x: -20 });
    steps(6);
    const tapped = c => c.frame.events.filter(e => e.type === "thimble");
    assert.deepEqual(tapped(a), [{ type: "thimble", from: "b", x: p.x, y: p.y, z: p.z }]);
    assert.deepEqual(tapped(b), tapped(a));
    const heard = a.frame.events.filter(e => e.type === "world" && e.event.type === "noise");
    assert.equal(heard.length, 1);
    const [noise] = heard.map(e => e.event);
    assert.equal(noise.actorId, "b");
    assert.equal(noise.surface, "metal");
    assert.equal(noise.loud, .24);
    assert.ok(Math.abs(noise.x - p.x) < .0001);
    assert.equal(a.frame.events.filter(e => e.type === "other" && e.loud === .24).length, 1);
    assert.equal(b.frame.events.some(e => e.type === "other"), false);
  }
});

test("the thief at the desk can point a caller to a real arch without attracting a second response", () => {
  for (const id of ["cellar", "attic"]) {
    const { a, b, go, steps } = group();
    go(id);
    a.receive({ type: "retreat", token: a.ticket.token });
    a.ack();
    b.receive({ type: "tap", token: b.ticket.token });
    steps(6);
    assert.equal(a.frame.pull?.id, id);
    const [x,,z] = STATIONS[id], p = a.seat.pose;
    a.receive({ type: "answer", step: a.frame.pull.step, aim: { yaw: Math.atan2(p.x-x,p.z-z) } });
    steps(6);
    const e = b.frame.events.find(e => e.thread === "out");
    assert.ok(e);
    assert.ok(b.run.game.level.exits.some(a => a.x === e.x && a.y === e.y && a.z === e.z));
    assert.equal(b.frame.events.some(e => e.type === "world" && e.event.type === "noise" && e.event.loud === .24), false);
  }
});

function takeKey(who) {
  const { go, press } = who.travel();
  go(0, 0.72); go(0.475, 0.48); go(0.477, -0.228); press("brass_key");
  go(0.48, 0.225); go(1.142, 0.058); go(1.09, 1.64); go(0.65, 1.86); go(0, 2.5); press("arch");
}
function takeRing(who) {
  const { go, press } = who.travel();
  go(0, -1.51); press("tide_ring");
  go(0.24, -1.55); press("sluice"); go(0, -1.5);
  go(0, 2.505, dash); press("arch");
}
function takeSun(who) {
  const { go, press } = who.travel();
  go(-0.22, 2.018); press("iris");
  go(0, 1.87); go(0, -1.849); go(1.16, -1.766); press("sun_crumb");
  go(0, -1.831); go(-0.31, -1.56); press("wick");
  go(0, -1.52); go(0, 2.51, dash); press("arch");
}
const abandon = (c) => c.receive({ type: "retreat", token: c.ticket.token });

for (const sell of [false, true]) test("a real key " + (sell ? "sold" : "kept") + ", a guest's ring, the keeper's loss, the sunlight and the shared projection", () => {
  let keeper = newProfile(), visitor = newProfile();
  const { room, a, b, go, steps } = group(keeper, visitor);
  go("cellar");
  takeKey(a);
  steps(200);
  abandon(b);
  assert.deepEqual(a.receipt.goods, ["brass_key"]);
  keeper = use(keeper, { type: "settle", receipt: a.receipt });
  assert.equal(available(keeper, "brass_key"), 1);
  a.ack(); b.ack();
  if (sell) keeper = use(keeper, { type: "sell", from: "lining", at: 0, itemId: "brass_key", quantity: 1 });
  a.receive({ type: "profile", home: publicHome(keeper), equippedIds: [] });
  assert.equal(b.room.home.soldIds.includes("brass_key"), sell);
  go("cellar");
  assert.deepEqual(b.ticket.progression.soldIds, keeper.soldIds);
  assert.deepEqual(b.ticket.progression.clues, []);
  a.travel().go(0, 1.18);
  takeRing(b);
  steps(340);
  assert.equal(a.receipt.result, "caught");
  assert.deepEqual(b.receipt.clues, ["tide_ring"]);
  assert.deepEqual(a.room.home.clues, ["tide_ring"]);
  assert.equal(room.home.storyRevision, 1);
  keeper = use(keeper, { type: "settle", receipt: a.receipt });
  visitor = use(visitor, { type: "settle", receipt: b.receipt });
  const replay = transact(visitor, { revision: visitor.revision, type: "settle", receipt: b.receipt });
  assert.equal(replay.ok, false);
  assert.equal(visitor.coins, 0);
  assert.deepEqual(visitor.home.clues, []);
  assert.deepEqual(visitor.soldIds, []);
  assert.deepEqual(visitor.receipts, []);
  const back = b.reconnect();
  assert.deepEqual(back.receipt, b.receipt);
  assert.deepEqual(back.room.home, a.room.home);
  assert.equal(back.room.home.soldIds.includes("brass_key"), sell);
  a.ack(); back.ack();
  a.choose("lens");
  assert.deepEqual(back.room.home.seated, ["tide_ring"]);
  assert.equal(room.projection, 0);
  go("attic", a, back);
  assert.equal(a.ticket.progression.storyRevision, 2);
  assert.deepEqual(a.ticket.progression.clues, ["tide_ring"]);
  takeSun(a);
  steps(220);
  assert.equal(a.receipt.result, "home");
  assert.deepEqual(a.receipt.clues, ["sun_crumb"]);
  abandon(back);
  a.ack(); back.ack();
  back.choose("lens");
  assert.equal(room.home.storyRevision, 4);
  assert.equal(a.room.home.seated.length, 2);
  assert.ok(room.projection > 0);
  steps(1440);
  assert.equal(room.projection, 0);
  a.choose("lens");
  assert.ok(room.projection > 0);
  assert.equal(room.home.storyRevision, 4);
  go("cellar", a, back);
  assert.deepEqual(back.ticket.progression.clues, ["tide_ring", "sun_crumb"]);
  assert.ok(a.run.game.items.every((i) => !i.memory));
});

test("a visitor watches the keeper unclip wax, takes it where it lands and brings it through the arch", () => {
  const fitted = newProfile();
  fitted.gear = fitted.equippedIds = ["false_bottom", "spool"];
  const { a, b, go, steps } = group(fitted);
  go("cellar");
  const first = a.travel();
  first.go(.24, 2.14); first.press("wax"); first.go(0, 2.22);
  const slot = a.run.game.items.findIndex(i => i.cargo === "wax");
  const look = { yaw: 0, look: true, over: slot };
  first.wait(.61, look);
  a.sync(); b.sync();
  const seen = b.frame.bodies.find(x => x.id === "a").view;
  assert.deepEqual(seen.gear, fitted.equippedIds);
  assert.equal(a.frame.bodies.find(x => x.id === "b").view.gear, undefined);
  assert.equal(a.mirror.game.keep.over, slot);
  assert.ok(Math.abs(a.mirror.game.keep.laid.z - a.run.game.keep.laid.z) < .00001);
  first.tick({ ...look, take: true });
  first.wait(.56, look);
  assert.equal(a.run.game.player.act?.kind, "out");
  assert.ok(b.run.game.items[slot].away);
  first.wait(.94, look);
  first.wait(.46);
  const pos = b.run.game.items[slot], owner = a.run.game.items[slot];
  assert.ok(!pos.away && !owner.bagged);
  assert.deepEqual([pos.x, pos.y, pos.z], [owner.x, owner.y, owner.z]);
  const second = b.travel();
  second.go(pos.x, pos.z + .075); second.press("wax");
  assert.ok(owner.away);
  const back = b.reconnect(), home = back.travel();
  home.go(0, 2.51); home.press("arch");
  steps(215);
  assert.deepEqual(back.receipt.goods, ["wax"]);
  abandon(a);
  assert.deepEqual(a.receipt.goods, []);
});

test("only one carrier of a trade piece. A resumed actor keeps the same bag, clock, controls and owner", () => {
  const { a, b, go, steps } = group();
  go("cellar");
  const t = a.travel(b);
  t.go(0.24, 2.14); t.press("wax");
  a.sync(); b.sync();
  assert.deepEqual(a.run.game.player.bag.map((i) => i.cargo), ["wax"]);
  assert.deepEqual(b.run.game.player.bag, []);
  t.go(0, 1.7); t.go(0, -1.51); t.press("tide_ring");
  assert.deepEqual(a.room.home.clues, []);
  const before = a.run;
  const resumed = a.reconnect();
  assert.equal(resumed.run, before);
  assert.equal(resumed.world.tick, before.game.tick);
  assert.ok(resumed.world.events.some((e) => e.type === "loot" && e.actorId === "a"));
  resumed.sync(); b.sync();
  const escape = resumed.travel();
  escape.go(0.24, -1.55); escape.press("sluice");
  assert.equal(b.run.game.open("sluice"), true);
  b.sync();
  assert.ok(b.mirror.game.open("sluice"));
  escape.go(0, -1.5); escape.go(0, 2.505, dash); escape.press("arch");
  steps(200);
  assert.deepEqual(resumed.receipt.goods, ["wax"]);
  assert.deepEqual(resumed.receipt.clues, ["tide_ring"]);
  if (!b.receipt) abandon(b);
  assert.deepEqual(b.receipt.goods, []);
});

test("two captured carriers and an abandoned replay cannot seat a tentative memory", () => {
  const { a, b, room, go, steps } = group();
  go("cellar");
  const t = a.travel(b);
  t.go(0, -1.51); t.press("tide_ring");
  assert.equal(room.home.storyRevision, 0);
  t.go(0, 1.18);
  steps(120 * 22);
  assert.equal(a.receipt.result, "caught");
  assert.equal(b.receipt.result, "caught");
  assert.deepEqual(room.home.clues, []);
  a.ack(); b.ack();
  go("cellar");
  assert.ok(a.run.game.items.some((it) => it.memory));
  abandon(a); abandon(b);
  assert.equal(room.home.storyRevision, 0);
});

test("the Hollow walks the same connected shadow and commits to one mark on both pages", () => {
  const { a, b, go, steps } = group();
  go("attic");
  b.travel().go(0, 1.27);
  let active = false, strike = false;
  for (let i = 0; i < 240 && !b.receipt; i++) {
    steps(6);
    if (b.receipt) break;
    a.sync(); b.sync();
    const x = a.mirror.game.threat, y = b.mirror.game.threat;
    assert.deepEqual(x.head, y.head);
    assert.deepEqual(x.strike, y.strike);
    active ||= x.active;
    strike ||= !!x.strike;
  }
  assert.ok(active);
  assert.ok(strike);
  assert.equal(a.run.game.mode, "play");
  assert.equal(b.receipt.result, "caught");
});

for (const fitted of [false, true]) test((fitted ? "fitted" : "unfitted") + " carrier loses a ring in the salt and resolves one wax once", () => {
  const profile = newProfile();
  if (fitted) profile.gear = profile.equippedIds = ["false_bottom"];
  const { room, a, b, go, steps } = group(profile);
  go("cellar");
  const t = a.travel();
  t.go(0.24, 2.14); t.press("wax"); t.go(0, 1.7); t.go(0, -1.51); t.press("tide_ring");
  t.go(0, -0.48);
  steps(120 * 18);
  assert.equal(a.receipt.result, "caught");
  assert.deepEqual(a.receipt.goods, fitted ? ["wax"] : []);
  assert.deepEqual(a.receipt.clues, []);
  assert.deepEqual(room.home.clues, []);
  assert.equal(b.run.game.items.find((item) => item.cargo === "wax").away, fitted);
  assert.equal(b.run.game.changed, true);
  const u = b.travel();
  if (!fitted) {
    u.go(0.24, 2.14); u.press("wax");
    u.go(0, 2.505); u.press("arch");
    steps(200);
    assert.deepEqual(b.receipt.goods, ["wax"]);
  } else abandon(b);
  assert.equal(a.receipt.goods.length + b.receipt.goods.length, 1);
});

test("a shutter held by a guest also dries the host's path. One piece of cheese makes one supper", () => {
  const { a, b, go, steps } = group();
  go("attic");
  const u = b.travel();
  u.go(-0.22, 2.018); u.press("iris");
  assert.equal(a.run.game.open("iris"), true);
  assert.equal(a.run.game.until("iris"), b.run.game.until("iris"));
  const v = a.travel();
  v.go(-0.19, 1.93); v.go(-0.7, 1.78); v.go(-0.81, 1.575);
  v.go(-0.863, 1.421); v.press("cheese");
  b.sync();
  assert.ok(b.mirror.game.items.find((i) => i.name === "cheese").away);
  v.go(-0.75, 1.78); v.go(0, 2.54); v.press("arch");
  steps(240);
  assert.equal(a.receipt.food, 4);
  assert.ok(b.run.game.items.find((i) => i.name === "cheese").away);
  abandon(b);
  assert.equal(b.receipt.food, 0);
});
