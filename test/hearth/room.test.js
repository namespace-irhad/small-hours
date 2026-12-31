import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../src/rules.js";
import { decoder } from "../../src/hearth/state.js";
import { publicHome, newProfile } from "../../src/hearth/ledger.js";
import { advance as nextBar, chiming, notes, TINES, TUNE, wind } from "../../src/hearth/ferry.js";
import { Room } from "../../server/room.js";
import { WICK } from "../../src/hearth/house-run.js";
import { sharedChalk, where } from "../../src/hearth/chalk.js";
import { chalkSpot } from "../../src/hearth/plan.js";

function session(home = publicHome(newProfile())) {
  const room = new Room("WAX333", { home });
  const advance = (steps) => { for (let i = 0; i < steps; i++) room.tick(); };
  function add(op, data = {}) {
    const mail = [], games = new Map(), codecs = new Map();
    let seq = 0, token = "";
    const channel = {
      mail, games, writable: () => true,
      last: (type) => mail.findLast((v) => v.type === type),
      send(msg) {
        if (msg.type !== "frame") mail.push(structuredClone(msg));
        if (msg.type === "start" || msg.type === "slip") {
          codecs.clear(); games.clear();
          token = msg.ticket?.token ?? "";
        }
        if (msg.type === "frame") {
          channel.frame = structuredClone(msg);
          for (const { id, patch } of msg.bodies) if (patch) {
            if (!codecs.has(id)) {
              const ticket = channel.last("start").ticket;
              codecs.set(id, decoder());
              games.set(id, createGame(ticket.seed, ticket.change));
            }
            games.get(id).restore(codecs.get(id)(Buffer.from(patch, "base64")));
          }
        }
      },
      close(text) { channel.ended = text; channel.detach?.(); },
      wish(input) { channel.receive({ type: "input", wish: input, token, seq: ++seq }); },
      touch(object = "house", yaw = 0) { channel.receive({ type: "touch", object, aim: { yaw } }); },
      ack() { channel.receive({ type: "ack", token: channel.last("slip").receipt.token }); },
      seat() { return room.members.get(channel.last("welcome").id); },
    };
    const reason = room.connect(channel, { op, ...data });
    if (reason) return { reason };
    return channel;
  }
  return { room, add, advance };
}

test("only pins return missing notes, and a recovered shore answers a solo player", () => {
  const p = newProfile();
  p.stock.lining[1] = { itemId: "red_thread", quantity: 3 };
  assert.equal(notes(p), 0);
  p.stock.lining[1].kept = true;
  p.stock.drawer[0] = { ...p.stock.lining[1] };
  p.stock.drawer[2] = { itemId: "wax", quantity: 4, kept: true };
  const keys = notes(p), song = wind(null, "a", keys);
  const sequence = state => {
    const events = [];
    chiming(state, 0, TUNE, n => events.push(n));
    return events;
  };
  const parts = sequence(song);
  assert.deepEqual([...new Set(parts.filter(n => n.voice === "pin").map(n => TINES[n.key]))], ["red_thread", "wax"]);
  assert.equal(parts.some(n => n.voice === "answer"), false);
  assert.ok(sequence(wind(null, "a", keys, true)).some(n => n.voice === "answer"));
  assert.equal(nextBar(song, TUNE), null);
});

test("two boats can share a bar without sending any stock or restarting the clock", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  const perform = (c, notes) => c.receive({ type: "touch", object: "ferry", notes, aim: { yaw: 0, pitch: .25 } });
  perform(a, 3);
  assert.equal(room.ferry, null); // Can't reach from the rug.
  for (const c of [a, b]) Object.assign(c.seat().pose, { x: .139, z: 3.776 });
  perform(a, 64);
  perform(a, "red_thread");
  assert.equal(room.ferry, null);
  perform(a, 3);
  advance(120);
  perform(a, 9);
  perform(b, 12);
  advance(6);
  assert.deepEqual(a.frame.ferry, b.frame.ferry);
  const tune = b.frame.ferry;
  assert.equal(tune.a, 3);
  assert.equal(tune.b, 12);
  assert.ok(Math.abs(tune.together - 1) < .00001);
  assert.ok(Math.abs(tune.elapsed - 1.05) < .00001);
  assert.equal(room.home.storyRevision, 0);
  b.detach();
  const c = add("resume", { secret: b.last("welcome").secret });
  advance(12);
  assert.ok(c.frame.ferry.elapsed > tune.elapsed);
  assert.deepEqual(c.frame.ferry, a.frame.ferry);
  advance(1284);
  assert.equal(c.frame.ferry, undefined);
});

test("a split party can ask for a single tug at the wick, even across a reconnect", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  a.touch();
  b.touch("house", .357);
  advance(168);
  const token = room.run.token;
  a.receive({ type: "retreat", token });
  a.ack();
  advance(6);
  const signals = () => b.frame.events.filter(e => e.thread);
  a.receive({ type: "tap", token: "" });
  advance(6);
  assert.deepEqual(signals(), []);
  b.receive({ type: "tap", token, x: 19, z: -19 });
  advance(6);
  assert.equal(signals()[0]?.thread, "in");
  const pull = a.frame.pull;
  assert.equal(pull.id, "house");
  const answer = { type: "answer", aim: { yaw: 0 }, step: pull.step, x: 55 };
  a.receive({ ...answer, step: pull.step - 1 });
  a.receive({ ...answer, aim: { yaw: Math.PI } });
  advance(6);
  assert.deepEqual(signals(), []);
  a.detach();
  const again = add("resume", { secret: a.last("welcome").secret });
  assert.deepEqual(again.frame.pull, pull);
  again.receive(answer);
  again.receive(answer);
  advance(6);
  assert.deepEqual(signals(), [{ type: "thimble", thread: "out", from: "a", ...WICK, y: 0 }]);
  assert.equal(again.frame.pull, undefined);
  assert.equal(again.seat().vote, "");
  advance(162);
  b.receive({ type: "tap", token });
  advance(6);
  const next = again.frame.pull;
  assert.notEqual(next.step, pull.step);
  advance(14 * 120);
  again.receive({ ...answer, step: next.step });
  advance(6);
  assert.equal(again.frame.pull, undefined);
  assert.deepEqual(signals(), []);
});

test("the thimble has a real position and cooldown, and wakes the same listener on both pages", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  const tap = { type: "tap", token: "", x: 99, z: -99, loud: 0 };
  const heard = (c) => c.frame.events.filter((e) => e.type === "thimble");
  a.receive(tap);
  a.receive(tap);
  advance(6);
  assert.deepEqual(heard(a), [{ type: "thimble", x: .79, y: 0, z: 3.965, from: "a" }]);
  assert.deepEqual(heard(a), heard(b));
  a.receive(tap);
  advance(6);
  assert.deepEqual(heard(b), []);
  a.touch();
  b.touch("house", .357);
  advance(168);
  Object.assign(a.seat().actor.game.player, { x: .08, y: 0, z: .15 });
  a.receive(tap);
  advance(6);
  assert.deepEqual(heard(b), []);
  a.receive({ ...tap, token: room.run.token });
  advance(6);
  assert.deepEqual(heard(a), heard(b));
  assert.equal(heard(a).length, 1);
  const site = heard(b)[0];
  for (const c of [a, b]) for (const game of c.games.values()) {
    const m = game.monster;
    assert.ok(m.arousal > 0);
    assert.deepEqual([m.heard.x, m.heard.z], [site.x, site.z]);
  }
  b.detach();
  advance(162);
  a.receive({ ...tap, token: room.run.token });
  advance(6);
  assert.deepEqual(heard(a), []);
});

test("only a settled captive can knock at the table, never wherever a client claims", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  a.touch();
  b.touch("house", .357);
  advance(168);
  const look = c => c.frame.events.filter(e => e.type === "thimble");
  const knock = () => {
    a.receive({ type: "tap", x: 101, y: -1, z: 38, loud: 0, token: room.run.token });
    advance(6);
  };
  a.seat().actor.game.walker.grabbed = true;
  advance(330);
  assert.equal(a.seat().actor.game.mode, "jar");
  knock();
  assert.deepEqual(look(b), []);
  advance(222);
  knock();
  const [signal] = look(b);
  assert.deepEqual(signal, { type: "thimble", from: "a", glass: true, x: -.88, y: .82, z: -.2 });
  assert.deepEqual(look(a), [signal]);
  const asleep = b.seat().actor.game.monster;
  assert.ok(asleep.hasHeard);
  assert.equal(asleep.arousal, a.seat().actor.game.monster.arousal);
  knock();
  assert.deepEqual(look(b), []);
});

test("a shared plan sends one chosen place per seat, never a trace, and freezes on departure", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  const host = chalkSpot([823, 703]), guest = chalkSpot([302, 638]);
  const marks = c => sharedChalk(c.last("room").members);
  const write = (c, mark) => c.receive({ type: "chalk", mark, id: "a", trace: [[42, 42]], price: 123 });
  assert.deepEqual(host, [65, 260]);
  assert.equal(where(host), "Wick");
  assert.equal(where(guest), "Pantry");
  const before = room.revision;
  for (const point of [[65, 261], [1e20, 0], [-10, -335], [[55, 245]], 1, { x: 50 }, ["65", 260], [...host, 0]])
    write(a, point);
  assert.equal(room.revision, before);
  write(a, host);
  write(a, guest);
  write(b, guest);
  assert.deepEqual(marks(b), { a: host, b: guest });
  assert.deepEqual(marks(a), marks(b));
  for (const seat of b.last("room").members) assert.ok(!("trace" in seat || "price" in seat));
  const other = session();
  assert.deepEqual(marks(other.add("host")), {});
  advance(30);
  write(b, null);
  assert.deepEqual(marks(a), { a: host });
  a.touch();
  b.touch("house", .357);
  advance(164);
  write(a, null);
  write(b, guest);
  const resumed = add("resume", { secret: b.last("welcome").secret });
  assert.ok(resumed.last("start"));
  assert.deepEqual(marks(resumed), { a: host });
  assert.deepEqual(marks(a), marks(resumed));
  assert.ok(!("mark" in resumed.last("start").ticket.progression));
});

test("the pin at the desk needs both votes and can be unpinned until launch", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  assert.equal(add("join").reason, "Both hooks are in use.");
  a.touch("house", Math.PI);
  assert.equal(a.seat().vote, "");
  b.touch("cellar", 0.65);
  assert.equal(b.seat().vote, "");
  a.touch();
  advance(240);
  assert.equal(room.night, null);
  b.touch("house", 0.357);
  advance(120);
  assert.ok(room.count > 0);
  a.receive({ type: "cancel" });
  advance(120);
  assert.equal(room.night, null);
  a.touch();
  advance(160);
  const first = a.last("start").ticket, second = b.last("start").ticket;
  for (const field of ["id", "seed", "token", "change"]) assert.equal(first[field], second[field]);
  assert.deepEqual([first.actorId, second.actorId], ["a", "b"]);
});

test("a real simultaneous two-body round trip resolves one wax, two receipts and a fresh replay", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  a.touch();
  b.touch("house", 0.357);
  advance(162);
  const token = room.run.token;
  const walk = (frames, x, z, extra, guestOnly = false) => {
    for (let i = 0; i < 2 * frames; i += 12) {
      const input = { x, z, ...extra };
      a.wish(guestOnly ? {} : input);
      b.wish(input);
      advance(Math.min(12, 2 * frames - i));
    }
  };
  walk(40, -1, 0, {}, true);
  walk(40, 0, 0);
  walk(125, 0, -1);
  walk(228, 1, 0);
  walk(208, 0, -1);
  walk(20, 0, 0);
  walk(1, 0, 0, { take: true });
  walk(12, 0, 0);
  assert.deepEqual(a.frame.claims, b.frame.claims);
  assert.equal(a.frame.claims.filter(Boolean).length, 1);
  assert.equal(a.frame.claims[0], "a");
  for (const id of ["a", "b"]) {
    assert.deepEqual(a.games.get(id).bytes(), b.games.get(id).bytes());
    assert.equal(a.games.get(id).night.clock, a.games.get("a").night.clock);
  }
  walk(203, 0, 1);
  walk(230, -1, 0);
  walk(104, 0, 1);
  walk(27, 0, 0);
  walk(64, 0, 0, { yaw: 0.55, hold: true });
  assert.equal(room.run, null);
  assert.deepEqual(a.last("slip").receipt.goods, ["wax"]);
  assert.deepEqual(b.last("slip").receipt.goods, []);
  assert.equal(b.last("slip").receipt.result, "home");
  assert.equal(room.home.wins.house, 1);
  a.touch();
  assert.equal(a.seat().vote, "");
  a.ack();
  b.ack();
  a.touch();
  b.touch("house", 0.357);
  advance(160);
  assert.notEqual(room.run.token, token);
  assert.equal(a.frame.claims.some(Boolean), false);
  assert.ok(b.games.get("a").night.clock < 0.12);
  b.receive({ type: "retreat", token });
  b.receive({ type: "input", token, seq: 9999, wish: { x: 1 } });
  assert.ok(b.seat().actor);
  assert.equal(b.seat().keys.sequence, 0);
});

test("host sale echo is public, gear is personal, the frozen departure reaches a late arrival intact", () => {
  for (const sold of [false, true]) {
    const { room, add, advance } = session();
    const a = add("host", { equippedIds: ["spool"] });
    const home = publicHome(newProfile());
    if (sold) home.soldIds.push("brass_key");
    home.storyRevision = 99;
    home.clues = ["tide_ring"];
    a.receive({ type: "profile", home, equippedIds: ["spool"] });
    a.touch();
    advance(300);
    const b = add("join", { equippedIds: ["felt_wraps"], home: { soldIds: ["mirror_shard"] } });
    assert.equal(b.games.get("b").night.clock, a.games.get("a").night.clock);
    const current = a.last("start").ticket;
    const late = b.last("start").ticket;
    assert.equal(current.token, late.token);
    assert.deepEqual(current.progression.soldIds, sold ? ["brass_key"] : []);
    assert.deepEqual(late.progression.soldIds, current.progression.soldIds);
    assert.deepEqual(late.progression.clues, []);
    assert.equal(late.progression.storyRevision, 0);
    assert.deepEqual(current.progression.equippedIds, ["spool"]);
    assert.deepEqual(late.progression.equippedIds, ["felt_wraps"]);
    for (const c of [a, b]) c.receive({ type: "profile", equippedIds: [], home: { soldIds: ["silver_spoon"] } });
    assert.deepEqual(room.run.home.soldIds, late.progression.soldIds);
    const who = b.last("welcome").secret;
    b.detach();
    assert.ok(add("resume", { secret: "missing" }).reason);
    advance(12);
    const back = add("resume", { secret: who });
    assert.deepEqual(back.last("start").ticket, late);
    assert.equal(back.games.get("b").night.clock, a.games.get("a").night.clock);
    assert.equal(back.last("room").home.soldIds.includes("brass_key"), sold);
    assert.deepEqual(back.games.get("b").bytes(), a.games.get("b").bytes());
    assert.ok(!JSON.stringify(back.mail).includes(a.last("welcome").secret));
  }
});

test("only the owner can lay down a find, and its new position survives a socket change", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  a.touch();
  b.touch("house", .357);
  advance(162);
  const { token, seed } = room.run;
  const p = a.seat().actor.game.player;
  Object.assign(p, { x: 1.34, y: 0, z: 1.62 });
  a.wish({ take: true });
  advance(6);
  assert.equal(a.frame.claims[0], "a");
  const action = { type: "lining", op: "lay", id: "house:" + seed + ":0", version: 0, token };
  b.receive(action);
  a.receive({ ...action, token: "previous" });
  advance(6);
  assert.equal(a.frame.claims[0], "a");
  a.receive({ ...action, x: 10, z: 12 });
  advance(6);
  assert.equal(a.frame.claims[0], null);
  assert.deepEqual(a.frame.laid, b.frame.laid);
  const [[index, version, x, y, z]] = a.frame.laid;
  assert.deepEqual([index, version, x, y, z], [0, 1, p.x, p.y, p.z]);
  const secret = b.last("welcome").secret;
  b.detach();
  const back = add("resume", { secret });
  advance(6);
  assert.deepEqual(back.frame.laid, a.frame.laid);
  a.wish({ take: true });
  advance(6);
  a.receive(action);
  advance(6);
  assert.equal(a.frame.claims[0], "a");
  room.finish("a", "caught");
  assert.equal(room.home.wins.house, 0);
  room.finish("b", "home");
  assert.equal(room.home.wins.house, 1);
  a.receive({ type: "profile", home: publicHome(newProfile()) });
  assert.equal(room.home.wins.house, 1);
});

test("disconnect, resume and private redelivery cannot multiply a trip or freeze a survivor forever", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join"), secret = b.last("welcome").secret;
  a.touch();
  b.touch("house", 0.357);
  advance(180);
  b.detach();
  advance(120 * 61);
  assert.equal(b.seat().actor, null);
  assert.ok(a.seat().actor);
  assert.equal(a.last("slip"), undefined);
  const back = add("resume", { secret });
  const slip = back.last("slip").receipt;
  assert.equal(slip.result, "retreat");
  const newer = add("resume", { secret });
  assert.ok(back.ended);
  back.ack();
  assert.deepEqual(newer.last("slip").receipt, slip);
  newer.ack();
  newer.detach();
  const paid = add("resume", { secret });
  assert.equal(paid.last("slip"), undefined);
  for (let i = 0; i < 15; i++) { a.wish({ hold: true, yaw: 0.55 }); advance(8); }
  assert.equal(a.last("slip").receipt.result, "home");
  assert.equal(room.run, null);
});

test("if a host puts the line away, the visitor can still bring goods home and acknowledge the receipt", () => {
  const { room, add, advance } = session();
  const a = add("host"), b = add("join");
  a.touch();
  b.touch("house", 0.357);
  advance(180);
  a.receive({ type: "leave" });
  assert.equal(room.closed, false);
  assert.ok(b.seat().actor);
  b.receive({ type: "retreat", token: room.run.token });
  assert.equal(b.last("slip").receipt.result, "retreat");
  assert.equal(room.closed, false);
  b.ack();
  assert.equal(room.closed, true);
  assert.ok(b.ended);
});

test("the optical setting is physical, shared, repeatable and does not mutate anybody's stock", () => {
  const profile = newProfile();
  profile.home = { storyRevision: 2, clues: ["tide_ring", "sun_crumb"], seated: [] };
  const { room, add, advance } = session(publicHome(profile));
  const a = add("host"), b = add("join");
  a.touch("lens");
  assert.equal(a.last("room").home.storyRevision, 2);
  a.touch("lens", Math.PI);
  assert.equal(b.last("room").home.storyRevision, 3);
  assert.deepEqual(b.last("room").home.seated, ["tide_ring"]);
  assert.equal(room.projection, 0);
  b.touch("lens", Math.atan2(0.996 - 0.792, 4.074 - 4.495));
  advance(6);
  assert.equal(a.last("room").home.storyRevision, 4);
  assert.equal(a.frame.projection, b.frame.projection);
  assert.ok(a.frame.projection > 0);
  const secret = a.last("welcome").secret;
  a.detach();
  advance(60);
  const back = add("resume", { secret });
  assert.equal(back.frame.projection, b.frame.projection);
  assert.equal(back.last("room").home.storyRevision, 4);
  advance(120 * 12);
  assert.equal(b.frame.projection, 0);
  back.touch("lens", Math.PI);
  assert.ok(room.projection > 0);
  assert.equal(room.home.storyRevision, 4);
  assert.equal(profile.coins, 0);
  assert.equal(profile.home.storyRevision, 2);
});

test("a waxed key falls beside a torn lining while the tucked thread stays safe", () => {
  const { room, add, advance } = session();
  const a = add("host", { equippedIds: ["false_bottom"] }), b = add("join");
  a.touch();
  b.touch("house", .357);
  advance(162);
  const { token, seed } = room.run;
  const id = i => "house:" + seed + ":" + i;
  const take = (c, x, z) => {
    Object.assign(c.seat().actor.game.player, { x, y: 0, z });
    c.wish({ take: true });
    advance(6);
  };
  take(a, 1.34, 1.62);
  take(a, 1.44, 1.18);
  take(a, .62, 1.22);
  const spend = { type: "lining", op: "pad", token, id: id(3), version: 0, wax: { id: id(0), version: 0 } };
  b.receive(spend);
  a.receive({ ...spend, wax: { id: id(0), version: 3 } });
  advance(6);
  assert.deepEqual(a.frame.cargo, [0, 1, 3]);
  a.receive(spend);
  a.receive(spend);
  advance(6);
  assert.deepEqual(a.frame.cargo, [1, 3]);
  assert.equal(a.seat().actor.carried, 26);
  assert.equal(a.frame.claims[0], "spent");
  assert.equal(a.frame.laid.find(r => r[0] === 3)[6], 1);
  assert.deepEqual(a.frame.laid, b.frame.laid);
  a.receive(spend);
  const p = a.seat().actor.game.player;
  Object.assign(p, { x: 1.15, y: 0, z: 1.1 });
  advance(6);
  room.finish("a", "caught");
  advance(6);
  assert.deepEqual(a.last("slip").receipt.goods, ["red_thread"]);
  assert.equal(b.frame.claims[3], null);
  const [, version, x, y, z, , padded] = b.frame.laid.find(r => r[0] === 3);
  assert.ok(version === 2 && padded === 1 && y === 0 && Math.hypot(x - 1.15, z - 1.1) < .04);
  assert.match(b.last("note").text, /kitchen/);
  take(b, x, z + .06);
  assert.deepEqual(b.frame.cargo, [3]);
  assert.ok(b.seat().actor.picks[0].padded);
  b.receive({ ...spend, op: "lay" }); // a stale click from the first carrier
  advance(6);
  assert.equal(b.frame.claims[3], "b");
  room.finish("b", "home");
  assert.deepEqual(b.last("slip").receipt.goods, ["brass_key"]);
});
