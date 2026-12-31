import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure } from "../../src/adventures/index.js";
import { onEdge, shadowWays, shadedAt } from "../../src/adventures/shadows.js";
import { reach } from "../../src/adventures/view/impression.js";
import { RATE, flat, pt } from "../../src/adventures/measure.js";
import { traveller } from "./route.js";

test("both sight glasses predict the last safe tick when the shutter and lamp overlap", () => {
  for (const changed of [false,true]) for (const late of ["wick","iris"]) {
    const first = late === "wick" ? "iris" : "wick";
    const timers = { [first]:3*RATE, [late]:7*RATE };
    const g = { changed, until: name => timers[name] };
    const w = shadowWays(), expiration = shadedAt(g);
    const centre = pt(0,0,.83), detour = pt(1.65,0,.46);
    for (const tick of [3*RATE-1,3*RATE,7*RATE-1,7*RATE]) {
      w.change(changed,tick<timers.iris,tick<timers.wick);
      assert.equal(!!w.closest(centre),tick>=expiration);
      assert.equal(!!w.closest(detour),changed && tick>=expiration);
      for (const e of w.list) if (e.control)
        assert.equal(e.live,tick>=shadedAt(g,e.control));
    }
  }
});

test("the ash moves once along each live length, meeting round the far side of a loop", () => {
  const w = shadowWays();
  for (const cuts of [[false,false], [true,false], [false,true]]) {
    w.change(true,...cuts);
    const at = w.closest(pt(-1.541,0,.22)), length = w.list.map(() => 0);
    w.transmit(at, (e,a,b,r) => {
      const span = Math.abs(b-a);
      assert.ok(e.live);
      length[e.id] += span;
      const mid = onEdge(e,(a+b)*.5);
      assert.ok(Math.abs(w.advance(at,mid)-r-span*.5) < 1e-7);
    });
    for (const e of w.list) assert.ok(Math.abs(length[e.id] - (e.live ? e.length : 0)) < 1e-7);
  }
});

// Keep the second traveller within reach of the brass while the first one
// carries wax. Use the timed seam emitted at the controls, never a warp or
// an assignment to either thief's pin, gear, power or purse.
function twoHands(cooled, west) {
  const opts = { id:"attic", seed:137, progression: { clues:cooled ? ["sun_crumb"] : [] } };
  const a = createAdventure({...opts, actorId:"a", onEvent(e) { if (e.type === "seam") b.receive(e); }});
  const b = createAdventure({...opts, actorId:"b", onEvent(e) { if (e.type === "seam") a.receive(e); }});
  const hold = traveller(a,(dt,input) => { a.update(dt,input); b.update(dt); });
  const cross = traveller(b,(dt,input) => { a.update(dt); b.update(dt,input); });
  if (cooled) {
    hold.go(0,-1.849,{run:true});
    hold.go(-.353,-1.649);
  } else hold.go(-.213,2.008);
  cross.go(-.842,2.18);
  cross.go(-.842,1.495);
  cross.press("wax");
  cross.go(-.842,2.14);
  if (west) {
    cross.go(-1.72,2.139);
    cross.go(-1.72,1.11);
  } else {
    cross.go(0,2.128);
    if (cooled) {
      cross.go(-.213,2.008);
      cross.press("iris");
    }
    cross.go(0,1.119);
  }
  const g = b.game;
  for (let i=0;i<840 && !g.pinned;i++) cross.tick({});
  assert.ok(g.pinned > 2*RATE);
  cross.wait(1.95);
  hold.press(cooled ? "wick" : "iris");
  assert.equal(g.slipped,false);
  assert.equal(g.body.hasSack,true);
  if (west) {
    assert.ok(g.pinned);
    cross.wait(.34);
    assert.equal(b.outcome.result,"caught");
  } else {
    assert.equal(g.pinned,0);
    assert.ok(g.events.some(e => e.type === "unpin"));
    cross.go(0,2.51,{run:true});
    cross.press("arch");
    assert.equal(b.outcome.result,"home");
    assert.equal(b.outcome.extracted[0].itemId,"wax");
  }
  a.dispose(); b.dispose();
}

test("a friend opens the shutter in time to lift the press and save the sack", () => twoHands(false,false));
test("a friend can take both feeds out with a lamp on the upper step", () => twoHands(true,false));
test("the shutter cannot release a thief pinned upstream of the cut", () => twoHands(false,true));

test("the west press takes a direct grab and leaves the meal for a second attempt", () => {
  const run = createAdventure({id:"attic",seed:312});
  const t = traveller(run), g = run.game, wheel = g.items.find(i => i.slot === "round");
  t.go(-2.104,2.229);
  t.go(-2.087,.651);
  t.go(-1.871,.641,{run:true});
  t.press("wheel");
  assert.ok(g.pinned > 0);
  assert.ok(!wheel.inHand && !wheel.bagged && !wheel.away);
  t.wait(.27,{hold:true});
  assert.ok(g.slipped && !g.body.hasSack);
  t.wait(.32);
  t.press("lift");
  t.go(-2.087,.651,{run:true});
  t.wait(2.7);
  assert.ok(!g.pinned && !g.threat.connected && !g.immune);
  const aim = {yaw:-2.65,pitch:-.088};
  t.tick({...aim,toss:true});
  t.wait(1.68,aim);
  assert.ok(g.threat.peal && g.body.crumbs === 2);
  t.go(-1.871,.641,{run:true});
  t.press("wheel");
  assert.ok(wheel.bagged && !g.pinned);
  t.go(-2.233,.694,{run:true});
  t.go(-2.102,2.211);
  t.go(0,2.53);
  t.press("arch");
  assert.equal(run.outcome.food,9);
  run.dispose();
});

test("the tin can still be rung from beside the camera on a later night", () => {
  const run = createAdventure({id:"attic",seed:137,
    progression:{clues:["tide_ring","sun_crumb"],equippedIds:["felt_wraps"]}});
  const t = traveller(run), g = run.game;
  t.go(-1.436,2.144);
  t.go(-1.436,.678);
  assert.ok(!g.threat.connected);
  const aim = {yaw:2.776,pitch:-.099};
  t.tick({...aim,toss:true});
  t.wait(1.27,aim);
  assert.ok(g.threat.peal);
  t.go(-1.557,.647);
  t.press("wheel");
  t.go(-1.434,.661,{run:true});
  t.go(-1.436,2.144);
  t.go(0,2.53);
  t.press("arch");
  assert.equal(run.outcome.food,9);
  run.dispose();
});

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
