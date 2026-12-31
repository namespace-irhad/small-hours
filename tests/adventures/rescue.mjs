// Optional companion to hearth.mjs. Load the other branch's real crossing
// adapter and receipts. Exercise a rescue at the upper step with one Hollow.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createAdventure } from "../../src/adventures/index.js";
import { RATE } from "../../src/adventures/measure.js";
import { traveller } from "./route.js";

if (!process.argv[2]) throw Error("Pass the path to the Hearth snapshot");
const bring = (p) => import(pathToFileURL(resolve(process.argv[2],p)));
const { loadAdventures } = await bring("server/crossing.js");
const { showCrossing } = await bring("src/hearth/crossing-view.js");
const { newProfile, publicHome, recover, departure, validSlip } = await bring("src/hearth/ledger.js");
const leave = await loadAdventures(new URL("../../src/adventures/", import.meta.url));
const home = publicHome(newProfile());
recover(home, ["sun_crumb"]);
const common = { token: "press", id:"attic", seed:137, progression:departure(home,[]) };
const room = leave(common);
const carrier = room.enter({...common,actorId:"a"});
const guide = room.enter({...common,actorId:"b"});
const mirror = createAdventure(carrier.ticket);
const g = carrier.game;
const ignore = () => {};
function travel(actor, crossing = room, tell = ignore) {
  return traveller(actor.sim, (dt, input) => {
    const wishes = { a:{}, b:{}, [actor.id]:input };
    for (let i=0;i<Math.round(dt*RATE);i++) {
      crossing.update(wishes,ignore,tell);
      wishes[actor.id] = { ...input, take:false, drop:false, toss:false };
    }
  });
}
function compare() {
  const { view } = room.frame().bodies.find((b) => b.id === carrier.id);
  showCrossing(mirror.game,JSON.parse(JSON.stringify(view)));
  assert.equal(mirror.game.pinned,g.pinned);
  assert.equal(mirror.game.threat.connected,g.threat.connected);
  assert.equal(mirror.game.threat.active,g.threat.active);
  assert.equal(g.threat.head,guide.game.threat.head);
  assert.deepEqual(mirror.game.player.bag.map((i) => i.cargo),["wax"]);
}

const t = travel(guide), u = travel(carrier);
t.go(0,2.153);
t.go(0,-1.849,{run:true});
t.go(-.353,-1.649);
u.go(-.842,2.18);
u.go(-.842,1.495);
u.press("wax");
u.go(-.842,2.14);
u.go(-.213,2.008);
u.press("iris");
u.go(0,1.119);
for (let i=0;i<840 && !g.pinned;i++) u.tick({});
assert.ok(g.pinned > 2*RATE && g.open("iris") && g.threat.connected);
compare();
u.wait(2);
t.press("wick");
t.tick({});
assert.ok(!g.pinned && !g.slipped && !g.threat.connected);
compare();
u.go(0,2.511,{run:true});
u.press("arch");
u.wait(1.75);
const slip = room.leave(carrier.id);
assert.ok(validSlip(slip));
assert.equal(slip.result,"home");
assert.deepEqual(slip.goods,["wax"]);
assert.equal(room.leave(guide.id).goods.length,0);
mirror.dispose();
room.dispose();
console.log("One Hollow, both feeds. The lamp freed the keeper and the wax came home.");

// Lure the same Hollow from across the dark strip. The other thief can
// take the whole round. No second copy may remain after they leave.
const ticket = { ...common, token:"breakfast" };
const west = leave(ticket), heard = new Set();
const note = (id,e) => { if (e.type === "tin") heard.add(id); };
const pay = west.enter({...ticket,actorId:"a"});
const eat = west.enter({...ticket,actorId:"b"});
const bait = travel(pay,west,note), grab = travel(eat,west,note);
bait.go(-2.104,2.229);
bait.go(-2.087,.651);
grab.go(-1.436,2.144);
grab.go(-1.436,.678);
const aim = {yaw:-2.65,pitch:-.088};
bait.tick({...aim,toss:true});
bait.wait(1.34,aim);
assert.deepEqual(heard,new Set(["a","b"]));
assert.ok(pay.game.threat.peal && pay.game.threat.peal === eat.game.threat.peal);
grab.go(-1.557,.647);
grab.press("wheel");
assert.ok(!eat.game.pinned && pay.game.items.find(i => i.slot === "round").away);
grab.go(-1.434,.661,{run:true});
grab.go(-1.436,2.144);
grab.go(0,2.53);
grab.press("arch");
grab.wait(1.75);
const supper = west.leave(eat.id);
assert.ok(validSlip(supper));
assert.equal(supper.food,9);
assert.ok(pay.game.items.find(i => i.slot === "round").away);
assert.equal(west.leave(pay.id).food,0);
west.dispose();
console.log("Two rims, one note. The keeper paid one crumb and the visitor took the round.");
