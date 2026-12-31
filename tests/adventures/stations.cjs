// Two trips with the keeper's completed story. The speaking tube is local
// scenery. No items, night credit or money arrive with the story snapshot.
const assert = require("node:assert/strict");

async function stations(page,c) {
  const store = () => c.read(() => ["thief","thief-away-v1"].map(k => localStorage.getItem(k)));
  const before = await store();
  const start = async (id) => {
    assert.ok(await c.read((id) => !!thief.adventures.enter({
      id, seed:137, progression:{ clues:["tide_ring","sun_crumb"], storyRevision:2 },
    }),id));
    await c.time(1.06);
  };
  const listen = async (yaw,name) => {
    await c.aim(yaw,-.013);
    await page.keyboard.down("Space");
    await c.time(.433);
    await c.frame(null,.077);
    await c.time(1.6);
    await c.frame(name,.085);
    assert.ok(await c.read(()=>{
      const g = thief.adventures.game, a = g.level.station;
      return Math.hypot(g.player.x-a.x,g.player.z-a.z) < .168 && g.body.holding && g.body.held > 1.75;
    }));
    await page.keyboard.up("Space");
    await c.time(.57);
  };
  const home = async (name,food) => {
    await c.use(name);
    const out = await c.read(()=>thief.adventures.current.outcome);
    assert.equal(out.result,"home");
    assert.equal(out.food,food);
    assert.deepEqual(out.clues,[]);
    await c.time(2.71);
    assert.equal((await c.sample()).id,"house");
    assert.deepEqual(await store(),before);
  };

  await start("cellar");
  await c.go(-2.152,2.307);
  await c.go(-2.152,.156);
  await c.go(-2.15,-.479);
  await c.go(-1.484,-.487);
  await c.aim(Math.PI,.43);
  await c.frame("ascending",.085);
  await c.go(-1.484,.876);
  await c.go(-.991,.866);
  await c.go(-.991,1.7);
  await c.go(-1.108,1.83);
  await listen(-Math.PI/2,"receiver");
  await c.aim(-.33,-.21);
  await c.frame("lookout",.086);
  const tray = await c.go(-1.603,1.812);
  assert.ok(tray.y > 1.35);
  assert.deepEqual((await c.use("wheel")).bag,["wheel"]);
  assert.ok(await c.read(()=>thief.adventures.game.threat.broke));
  await c.go(-2.146,1.809);
  assert.equal(await c.read(()=>thief.adventures.game.threat.marks.length),0);
  await c.time(.8);
  await page.keyboard.press("Tab");
  await c.time(.49);
  await c.frame(null,.08);
  await c.frame("balance",.082);
  assert.equal(await c.read(() => {
    const wheel = thief.adventures.root.parent.children.find(o => o.name === "wheel");
    return wheel.visible && thief.stash.over === "wheel" && wheel.scale.x;
  }),.62);
  await page.keyboard.press("Tab");
  await c.time(.59);
  await c.go(-2.156,2.48);
  await home("west",9);

  await start("attic");
  await c.go(-1.66,2.191);
  await c.aim(.431,.094);
  await c.frame("camera",.082);
  await c.go(-1.538,1.687);
  await c.go(-1.539,1.076,{ run:true });
  await c.go(-2.264,1.086,{ run:true,low:true });
  await listen(Math.PI/2,"reply");
  await c.go(-2.328,.9);
  assert.deepEqual((await c.use("pear")).bag,["pear"]);
  await c.go(-2.312,1.111);
  await c.aim(Math.PI,-.166);
  await c.frame(null,.087);
  await c.frame("film",.084);
  await c.go(-2.308,2.168);
  await c.go(.003,2.201);
  await c.go(0,2.506);
  await home("arch",3);
}
module.exports = { stations };
