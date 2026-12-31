import test from "node:test";
import assert from "node:assert/strict";
import { createAdventure } from "../../src/adventures/index.js";
import { answerAt, listening } from "../../src/adventures/places/station.js";
import { traveller } from "./route.js";

const seed = 137, clues = ["tide_ring","sun_crumb"];
const start = (id) => createAdventure({ id,seed,progression:{ clues, storyRevision:2 } });

test("both ends of the speaking tube follow the frozen pair, independent of a guest's local clues", () => {
  for (const id of ["cellar","attic"]) {
    const home = createAdventure({ id,seed,state:{clues},progression:{ clues:clues.slice(1),soldIds:["brass_key"] } });
    assert.ok(!home.level.station);
    const away = start(id), g = away.game, at = g.level.station;
    assert.ok(at && !g.items.some(it => it.memory));
    const box = g.space.hit(at.x,at.y,at.z,.11);
    assert.equal(box.name,"speaking-tube");
    assert.equal(listening(g),0);
    const rejoin = createAdventure({ id,seed,state:{ clues:[] },world:away.snapshot(),
      progression:{ storyRevision:2, clues:[...clues].reverse() } });
    assert.deepEqual(rejoin.level.station,at);
    assert.deepEqual(rejoin.level.pickups,g.level.pickups);
  }
});

function listen(g,t) {
  const yaw = g.level.station.face * Math.PI/2;
  t.wait(.9,{yaw});
  assert.equal(listening(g),0);
  t.wait(.9,{low:true,yaw:-yaw});
  assert.equal(listening(g),0);
  t.wait(1.28,{low:true,yaw});
  assert.ok(listening(g) > answerAt+1.38, t.info());
  t.wait(.53,{yaw});
  assert.equal(listening(g),0);
}

test("the upper contact is out of the salt, but the provisions crack their shelf above a real rail", () => {
  const r = start("cellar"), g = r.game, t = traveller(r);
  t.go(-2.152,2.307); t.go(-2.152,.156); t.go(-2.15,-.479);
  t.go(-1.484,-.487); t.go(-1.484,.676);
  assert.ok(g.threat.marking);
  t.go(-1.484,.876); t.go(-.991,.866); t.go(-.991,1.7); t.go(-1.108,1.83);
  assert.equal(g.player.y,g.level.station.y);
  assert.equal(g.space.surface(g.player),"board");
  listen(g,t);
  t.go(-1.603,1.812);
  assert.equal(g.space.surface(g.player),"crust");
  assert.equal(g.threat.marking,false);
  t.press("wheel");
  assert.ok(g.threat.marking && g.threat.broke);
  t.go(-2.146,1.809);
  assert.equal(g.threat.marks.length,0);
  assert.equal(g.space.surface(g.player),"rail");
  t.go(-2.156,2.481); t.press("west");
  assert.equal(r.outcome.food,9);
  assert.deepEqual(r.outcome.clues,[]);
});

test("the low camera slot looks into a live shadow, but a narrow band of light saves the listener", () => {
  const r = start("attic"), g = r.game, sounds = new Set();
  const t = traveller(r,(dt,input)=>{
    r.update(dt,input);
    for (const event of g.events) sounds.add(event.type);
  });
  assert.equal(g.space.hit(-2.059,0,1.086,.2)?.name,"lens");
  assert.equal(g.space.hit(-2.059,0,1.086,.11),null);
  assert.ok(g.threat.ways.closest({x:-1.732,y:0,z:1.08}));
  assert.equal(g.threat.ways.closest({x:-2.02,y:0,z:1.08}),null);
  t.go(-1.66,2.191); t.go(-1.538,1.687);
  t.go(-1.539,1.076,{run:true}); t.go(-2.264,1.086,{run:true,low:true});
  assert.ok(sounds.has("draw") && sounds.has("slam"));
  assert.equal(g.pinned,0);
  listen(g,t);
  t.go(-2.328,.9); t.press("pear");
  t.go(-2.312,1.113); t.go(-2.308,1.767);
  assert.equal(g.player.y,.324);
  t.go(-2.308,2.168); t.go(.003,2.201); t.go(0,2.506); t.press("arch");
  assert.equal(r.outcome.food,3);
  assert.deepEqual(r.outcome.clues,[]);
});
