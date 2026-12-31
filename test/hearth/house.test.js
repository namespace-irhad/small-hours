import test from "node:test";
import assert from "node:assert/strict";
import { CHANGES, createGame } from "../../src/rules.js";
import { atHome, atWick, handleFind, houseFinds, houseReceipt, nearFind, packFinds, stepThief, traveller } from "../../src/hearth/house-run.js";
import { arrive, releaseBody, reserved, stepPair } from "../../src/hearth/pair.js";
import { brace, myPush, pushBeat, witness } from "../../src/hearth/glass.js";
import { FIND, GLASS, GRAB, tracing, validTrace } from "../../src/hearth/tracing.js";

const idle = { x: 0, z: 0, yaw: 0, pitch: 0 };
function thief(id = "a", kit = [], change = 0, seed = 17) {
  const ticket = { token: "heist", id: "house", actorId: id, seed, progression: { equippedIds: kit } };
  return traveller(ticket, createGame(seed, change));
}
const position = (a, x, y, z) => Object.assign(a.game.player, { x, y, z });
const pair = (a, b, finds, frames, x = {}, y = {}) => {
  for (let i = 0; i < frames; i++) stepPair(a, b, finds, 1 / 120, { ...idle, ...x }, { ...idle, ...y });
};

test("all six Blood variants allow a physical trip out through the kitchen hole, a find and a wick return", () => {
  for (let variant = 0; variant < CHANGES; variant++) {
    const actor = thief("a", [], variant), { game } = actor, finds = houseFinds(17);
    const walk = (n, x, z, extra) => {
      for (let i = 0; i < n; i++) stepThief(actor, finds, 1 / 60, { ...idle, x, z, ...extra });
    };
    assert.ok(atHome(game.player));
    walk(125, 0, -1);
    walk(228, 1, 0);
    walk(208, 0, -1);
    walk(20, 0, 0);
    assert.equal(nearFind(game, finds, 0).itemId, "wax");
    walk(1, 0, 0, { take: true });
    walk(203, 0, 1);
    walk(230, -1, 0);
    walk(104, 0, 1);
    walk(27, 0, 0);
    assert.ok(atWick(game.player, 0.55));
    walk(64, 0, 0, { yaw: 0.55, hold: true });
    assert.equal(game.mode, "over");
    assert.equal(game.night.how, "slept");
    assert.ok(game.body.hasSack);
    const slip = houseReceipt(actor, "home", 0);
    assert.deepEqual(slip.goods, ["wax"]);
    assert.deepEqual(slip.trace[0], [70, 262, 0, 0]);
    assert.deepEqual(slip.trace.filter(p => p[3] === FIND).map(p => p[4]), ["wax"]);
    assert.equal(slip.trace.at(-1)[2], Math.round(10 * game.night.clock));
    assert.ok(validTrace(slip));
  }
});

test("a busy night fits one sheet, preserving the leap into the jar and rejecting forged knots", () => {
  const g = { mode: "play", night: { clock: 0 }, player: { x: 0, z: 0 } };
  const line = tracing(g);
  for (let i = 0; i < 2100; i++) {
    g.night.clock += .2;
    g.mode = i === 134 ? "caught" : i === 135 ? "jar" : "play";
    g.player.x = .8 * Math.sin(i * .65);
    line.mark();
  }
  const trace = line.finish();
  assert.equal(trace.length, 144);
  const glass = trace.findIndex(p => p[3] === GLASS);
  assert.equal(trace[glass - 1][3], GRAB);
  assert.ok(validTrace({ id: "house", trace }));
  assert.ok(!validTrace({ id: "attic", trace }));
  trace[3].push("key");
  assert.ok(!validTrace({ id: "house", trace }));
});

test("fittings use the native footfall and line rules without awarding a cork or a thread", () => {
  function check(kit) {
    const actor = thief("a", kit), { game: g } = actor, steps = [];
    position(actor, -0.6, 0, 0.12);
    g.remember(["needle", "match"], ["needle", "match"]);
    const memory = g.memory();
    for (let i = 0; i < 630; i++) {
      stepThief(actor, [], 1 / 120, { ...idle, x: -1 });
      for (const e of g.events) if (e.type === "step") steps.push(e.loud);
    }
    assert.deepEqual(g.memory(), memory);
    return { g, steps, actor };
  }
  const bare = check([]), soft = check(["felt_wraps"]), line = check(["spool"]);
  assert.ok(bare.steps.length);
  assert.equal(soft.steps[0], bare.steps[0] / 2);
  assert.equal(bare.g.player.y, 0);
  assert.equal(line.g.player.y, 0.82);
  Object.assign(line.g.player, { x: 0.71, y: 0, z: 2.58 });
  for (let i = 0; i < 100; i++) stepThief(line.actor, [], 1 / 120, { ...idle, yaw: 0.9, hold: true });
  assert.equal(line.g.night.how, "slept");
  assert.equal(line.g.memory().precious.includes("thread"), false);
});

test("two simultaneous hands can claim a trade find only once, with personal false bottom and loss", () => {
  const a = thief("a", ["false_bottom"]), b = thief("b"), finds = houseFinds(17);
  for (const actor of [a, b]) position(actor, 1.34, 0, 1.62);
  pair(a, b, finds, 1, { take: true }, { take: true });
  assert.equal(a.picks.length, 1);
  assert.equal(b.picks.length, 0);
  assert.deepEqual(houseReceipt(a, "caught", 0).goods, ["wax"]);
  assert.deepEqual(houseReceipt(b, "home", 0).goods, []);
  assert.deepEqual(houseReceipt(a, "dawn", 0).goods, []);
  assert.deepEqual(houseReceipt(a, "retreat", 0).goods, []);
  a.game.body.hasSack = false;
  Object.assign(a.game.body.sack, { x: 1.37, z: 1.65 });
  assert.deepEqual(houseReceipt(a, "home", 0).goods, []);
  assert.equal(packFinds(Array(4).fill({ itemId: "silver_spoon" })), null);
});

test("one chosen small find is tucked, another changes hands with its mass and audible clink", () => {
  const a = thief("a", ["false_bottom"]), b = thief("b"), finds = houseFinds(17);
  const [wax, thread, wire] = finds;
  for (const f of [wax, thread, wire]) {
    position(a, f.x, f.y, f.z + .04);
    pair(a, b, finds, 1, { take: true });
    pair(a, b, finds, 6);
  }
  assert.deepEqual(a.picks, [wax, thread, wire]);
  assert.equal(a.carried, 18);
  assert.deepEqual(houseReceipt(a, "caught").goods, ["wax"]);
  const tuck = { op: "tuck", id: thread.id, version: 0 };
  assert.ok(handleFind(b, tuck));
  assert.equal(handleFind(a, tuck), undefined);
  pair(a, b, finds, 1);
  assert.deepEqual(houseReceipt(a, "caught").goods, ["red_thread"]);
  assert.ok(handleFind(a, tuck));
  position(a, .98, 0, 1.55);
  position(b, .98, 0, 1.64);
  const lay = { op: "lay", id: wire.id, version: 0 };
  assert.equal(handleFind(a, lay), undefined);
  assert.ok(handleFind(a, lay));
  pair(a, b, finds, 1, { take: true });
  assert.equal(wire.owner, null);
  assert.equal(a.carried, 10);
  assert.equal(a.game.events.find((e) => e.laid)?.loud, wire.loud);
  assert.equal(a.game.monster.arousal, b.game.monster.arousal);
  pair(a, b, finds, 1, {}, { take: true });
  assert.equal(b.carried, 8);
  assert.equal(wire.owner, "b");
  assert.ok(handleFind(b, lay));
  assert.ok(handleFind(b, { ...lay, op: "tuck", version: 1 }));
  assert.deepEqual(houseReceipt(a, "home").goods, ["red_thread", "wax"]);
  assert.deepEqual(houseReceipt(b, "home").goods, ["copper_wire"]);
});

test("the original crust is reserved at reach, held in one sack, then committed to one shared supper", () => {
  const a = thief("a"), b = thief("b"), finds = houseFinds(17);
  for (const actor of [a, b]) position(actor, -1.3, 0.82, 0.5);
  pair(a, b, finds, 1, { take: true }, { take: true });
  assert.deepEqual([...reserved(a.game)], [0]);
  assert.deepEqual([...reserved(b.game)], []);
  pair(a, b, finds, 220);
  assert.deepEqual(a.game.player.bag.map((it) => it.name), ["crust"]);
  assert.deepEqual(b.game.player.bag, []);
  assert.equal(b.game.items[0].bagged, true);
  position(a, 0.76, 0, 2.62);
  pair(a, b, finds, 1);
  assert.deepEqual(a.game.stash, ["crust"]);
  assert.deepEqual(b.game.stash, ["crust"]);
  assert.equal(a.game.night.safe, 1);
  assert.equal(b.game.night.safe, 1);
  pair(a, b, finds, 60, {}, { take: true });
  assert.equal(b.game.player.bagged, 0);
  assert.equal(b.game.night.trips, 1);
});

test("a simultaneous two-carrier deposit serializes the cloth order", () => {
  const a = thief("a"), b = thief("b");
  for (const actor of [a, b]) {
    actor.game.night.orders[0].one = 0;
    actor.game.night.orders[0].two = 1;
  }
  a.game.player.bag = [a.game.items[0]];
  b.game.player.bag = [b.game.items[1]];
  pair(a, b, [], 1);
  for (const { game: g } of [a, b]) {
    assert.equal(g.night.trips, 2);
    assert.deepEqual(g.stash, ["crust", "crust2"]);
    // He eats the first crust before the second delivery, just as in solo.
    assert.equal(g.night.safe, 2);
    assert.equal(g.night.orders[0].done, false);
    assert.equal(g.night.eaten, 3);
  }
});

test("both clocks, listeners and effects agree when the second thief runs over bones", () => {
  const a = thief("a"), b = thief("b");
  position(b, 0.54, 0, 1.18);
  let loud = false;
  for (let i = 0; i < 180; i++) {
    pair(a, b, [], 1, {}, { x: i < 75 ? 1 : -1, run: true });
    loud ||= b.game.events.some((e) => e.type === "step" && e.surface === "bones");
    for (const field of ["arousal", "wake", "state", "notice"]) assert.equal(a.game.monster[field], b.game.monster[field]);
    for (const field of ["mood", "alert", "unease", "x", "z"]) assert.equal(a.game.walker[field], b.game.walker[field]);
    assert.equal(a.game.night.clock, b.game.night.clock);
  }
  assert.ok(loud);
  assert.ok(a.game.monster.arousal > 0 || a.game.monster.state !== "sleep");
  assert.ok(Math.abs(b.game.night.clock - 1.5) < 1e-9);
});

test("the wick waits for the other body, and a late arrival inherits the same world", () => {
  const a = thief("a"), b = thief("b");
  position(b, 1.34, 0, 1.75);
  const wick = { hold: true, yaw: 0.55 };
  pair(a, b, [], 122, wick);
  assert.equal(a.game.night.how, null);
  assert.equal(a.game.night.pinch, 0);
  const newcomer = thief("c");
  arrive(a.game, newcomer.game);
  assert.equal(newcomer.game.night.clock, a.game.night.clock);
  assert.equal(newcomer.game.walker.x, a.game.walker.x);
  assert.notEqual(newcomer.game.player.x, a.game.player.x);
  position(b, 0.84, 0, 2.62);
  pair(a, b, [], 98, wick);
  assert.equal(a.game.night.how, "slept");
});

test("the lining changes real movement weight without feeding rendered interpolation back into Blood", () => {
  const bare = thief(), laden = thief();
  for (const actor of [bare, laden]) {
    position(actor, 0.5, 0, 1.36);
    actor.game.smooth = true;
    actor.game.player.bag = [actor.game.items[0]];
  }
  laden.carried = 24;
  const dt = [1 / 60, 1 / 144, 1 / 120, 1 / 45, 1 / 30];
  for (let i = 0; i < 40; i++) for (const actor of [bare, laden]) {
    stepThief(actor, [], dt[i % dt.length], { ...idle, x: 1 });
  }
  assert.ok(laden.game.player.x < bare.game.player.x);
  for (const actor of [bare, laden]) assert.equal(actor.game.player.load, 0.06);
});

test("while one is being lifted the other can take a key, run, make noise and reach the table", () => {
  for (const seat of ["a", "b"]) {
    const a = thief("a"), b = thief("b"), finds = houseFinds(17);
    const [held, free] = seat === "a" ? [a, b] : [b, a];
    const during = (steps, wish) => pair(a, b, finds, steps, free === a ? wish : {}, free === b ? wish : {});
    position(held, 1.31, 0, 1.11);
    position(free, .608, 0, 1.273);
    held.game.walker.grabbed = true;
    during(seat === "a" ? 0 : 4, {});
    during(1, { take: true });
    const { game: h } = held, { game: g } = free;
    assert.equal(h.mode, "caught");
    assert.equal(g.mode, "play");
    assert.deepEqual(free.picks.map(f => [f.itemId, f.owner]), [["brass_key", free.id]]);
    assert.ok(g.events.some(e => e.type === "clink"));
    during(82, { run: true, x: 1 });
    assert.ok(g.player.x > .83);
    assert.ok(g.monster.arousal || g.monster.state !== "sleep");
    assert.equal(h.monster.arousal, g.monster.arousal);
    assert.equal(h.walker.palm.y, g.walker.palm.y);
    assert.equal(h.walker.grabbed, true);
    assert.equal(h.night.clock, g.night.clock);
    position(free, -1.3, .82, .5);
    during(1, { take: true });
    assert.deepEqual([...reserved(g)], [0]);
    during(237, {});
    assert.equal(h.mode, "jar");
    assert.equal(g.mode, "play");
    assert.equal(g.night.grabs, 0);
    assert.deepEqual(g.player.bag.map(it => it.name), ["crust"]);
    assert.equal(h.items[0].bagged, true);
    assert.deepEqual(houseReceipt(free, "home").goods, ["brass_key"]);
  }
});

test("a grab belongs to one body. The other thief gets a first chance too", () => {
  const a = thief("a"), b = thief("b");
  for (const actor of [a, b]) {
    position(actor, 1.35, 0, 1.2);
    actor.game.walker.grabbed = true;
  }
  pair(a, b, [], 365);
  assert.equal(a.game.mode, "jar");
  assert.equal(a.game.night.grabs, 1);
  assert.equal(b.game.mode, "play");
  assert.equal(b.game.night.grabs, 0);
  b.candleOut = true;
  b.game.walker.grabbed = true;
  pair(a, b, [], 365);
  assert.equal(b.game.mode, "jar");
  assert.equal(b.game.night.grabs, 1);
  assert.equal(a.game.night.how, null);
  // They are under a single glass prop. Equal contrary pushes cancel
  // at rest, but taking turns can free both on the very same tick.
  assert.equal(a.game.since, b.game.since);
  pair(a, b, [], 288, { z: -1 }, { z: 1 });
  assert.equal(a.game.night.swing, 0);
  for (let i = 0; i < 1650 && a.game.mode === "jar"; ++i) {
    const back = a.game.night.rate < 0;
    pair(a, b, [], 1, { z: back ? 1 : 0 }, { z: back ? 0 : -1 });
    assert.equal(a.game.night.swing, b.game.night.swing);
  }
  assert.equal(a.game.mode, "play");
  assert.equal(b.game.mode, "play");
  assert.equal([...a.game.events, ...b.game.events].filter(e => e.type === "shatter").length, 1);
  assert.equal(b.game.night.broke, 1);
});

test("trading the two lit keys at 20 Hz works with a delayed response from either side", () => {
  for (const together of [false, true]) {
    const a = thief("a"), b = thief("b");
    a.game.walker.grabbed = true;
    pair(a, b, [], 543);
    if (together) {
      b.game.walker.grabbed = true;
      pair(a, b, [], 543);
    } else position(b, -1.075, .82, -.2);
    const cue = (thief, other) => {
      const side = myPush(thief.game, other.game, thief.id, thief.help);
      return { z: pushBeat(thief.game, side) ? -side : 0 };
    };
    const left = Array(3).fill({}), right = Array(4).fill({});
    for (let i = 0; i < 318 && a.game.mode === "jar"; ++i) {
      left.push(cue(a, b));
      if (together) right.push(cue(b, a));
      pair(a, b, [], 6, left.shift(), together ? right.shift() : { yaw: -Math.PI / 2, pitch: -.28, hold: true });
    }
    assert.equal(a.game.mode, "play");
    assert.equal(b.game.mode, "play");
    assert.equal(b.game.night.broke, 1);
  }
});

test("the other thief gets the same firelight after the Walker blows the candle out", () => {
  const former = thief("a"), partner = thief("b");
  former.game.night.grabs = 1;
  partner.candleOut = true;
  for (const actor of [former, partner]) position(actor, -.63, .82, -.10);
  for (let i = 0; i < 60; ++i) {
    for (const actor of [former, partner]) stepThief(actor, [], 1 / 120, idle);
    assert.equal(partner.game.player.light, former.game.player.light);
    assert.equal(partner.game.night.grabs, 0);
    assert.equal(partner.game.night.clock, former.game.night.clock);
  }
});

test("a return push at the table uses the real glass, without an extra hand or a second clock", () => {
  const a = thief("a"), b = thief("b"), g = a.game, free = b.game;
  g.walker.grabbed = true;
  pair(a, b, [], 685);
  assert.equal(g.mode, "jar");
  const push = { hold: true, yaw: -Math.PI / 2, pitch: -.28 };
  assert.equal(brace(free, g, push), 0);
  position(b, -1.075, .82, -.2);
  assert.equal(brace(free, g, { ...push, pitch: -1.1 }), 0);
  assert.equal(brace(free, g, { ...push, yaw: 0 }), 0);
  assert.equal(brace(free, g, push), 1);
  const glass = [], shards = [];
  const see = witness({ things: { jar: (...v) => glass.push(v), shards: (v) => shards.push(v) } });
  let knocks = 0;
  for (let i = 0; i < 1550 && g.mode === "jar"; i++) {
    // The helper holds E. The captive pushes in the opposite direction
    // when the jar leans back. They still have to wait for the finger.
    pair(a, b, [], 1, { z: g.night.rate < -.005 ? 1 : 0 }, { ...push, take: i === 0, drop: i === 48 });
    if (g.events.some((e) => e.type === "clink")) ++knocks;
    if (!(i % 6)) see(g, 1 / 20);
    if (i === 150) {
      assert.equal(a.help, 1);
      assert.ok(Math.abs(g.night.swing) < .03);
    }
  }
  assert.equal(g.mode, "play");
  assert.ok(knocks > 2 && free.body.hasSack);
  assert.ok(g.events.some((e) => e.type === "shatter"));
  assert.ok(free.night.escaped);
  assert.equal(g.night.clock, free.night.clock);
  for (let i = 0; i < 14; ++i) see(g, 1 / 20);
  assert.ok(glass.some(([visible, , tip]) => visible && Math.abs(tip) > .26));
  assert.ok(glass.some(([, , , fell]) => fell < .56));
  assert.ok(shards.at(-1));
  assert.equal(brace(free, g, push), 0);
});

test("a final grab cannot take an innocent survivor or hold their supper hostage", () => {
  const a = thief("a"), b = thief("b");
  position(a, 1.36, 0, 1.1);
  a.game.night.grabs = 1;
  a.game.walker.grabbed = true;
  a.game.player.bag = [a.game.items[0]];
  b.game.player.bag = [b.game.items[1]];
  for (let i = 0; i < 370 && a.game.mode !== "over"; i++) pair(a, b, [], 1);
  assert.equal(a.game.night.how, "caught");
  assert.ok(b.game.night.clock > 2.59);
  assert.equal(b.game.night.day, 0);
  assert.equal(b.game.night.safe, 1);
  assert.equal(b.meals, 1);
  releaseBody(b.game, a.game);
  assert.equal(b.game.items[0].bagged, false);
  assert.equal(b.game.items[1].home, true);
  assert.equal(b.game.walker.grabbed, false);
  for (let i = 0; i < 420; i++) stepThief(b, [], 1 / 120, idle);
  assert.equal(b.game.night.safe, 1);
  assert.deepEqual(b.game.stash, ["crust2"]);
  assert.equal(b.meals, 1);
  assert.equal(a.meals, 0);
  for (let i = 0; i < 110; i++) stepThief(b, [], 1 / 120, { ...idle, yaw: 0.55, hold: true });
  assert.equal(b.game.night.how, "slept");
  assert.equal(houseReceipt(b, "home").food, 1);
});

test("disconnect returns a reserved crust without changing what the other body holds", () => {
  const a = thief("a"), b = thief("b");
  for (const actor of [a, b]) position(actor, -1.3, 0.82, 0.5);
  a.game.player.bag = [a.game.items[0]];
  b.game.player.bag = [b.game.items[1]];
  pair(a, b, [], 8);
  releaseBody(b.game, a.game);
  assert.equal(b.game.items[0].bagged, false);
  assert.deepEqual(b.game.player.bag.map((item) => item.name), ["crust2"]);
});

test("both deeper shelf and trunk placements have a Blood surface and can be reached at floor level", () => {
  for (const seed of [17, 18]) {
    const finds = houseFinds(seed);
    assert.equal(packFinds(finds), null);
    for (const f of finds.slice(8)) {
      const a = thief("a", [], 0, seed), g = a.game;
      position(a, f.x, f.y, f.z + .03);
      const input = { ...idle, low: f.z < -2.8 };
      for (let i = 0; i < 24; ++i) stepThief(a, finds, 1 / 120, input);
      assert.equal(g.player.grounded, true);
      assert.ok(Math.abs(g.player.y - f.y) < .003);
      assert.equal(nearFind(g, finds, 0), f);
      stepThief(a, finds, 1 / 120, { ...input, take: true });
      assert.equal(f.owner, "a");
      assert.deepEqual(houseReceipt(a, "home").goods, [f.itemId]);
    }
  }
});
