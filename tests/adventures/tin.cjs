// The west press with mouse and keyboard. Enter at the title and take
// the same little way under the house as a regular first trip.
const assert = require("node:assert/strict");

async function tin(page,c) {
  const before = await c.read(() => localStorage.getItem("thief"));
  await c.go(.717,2.369,{pitch:-.21});
  await c.door("attic");
  await c.go(-2.104,2.229);
  await c.go(-2.087,.651);
  await c.aim(-1.763,.089);
  await c.frame("stamp",.074);
  await c.aim(-2.65,-.088);
  await page.mouse.down();
  await page.mouse.up();
  await c.time(1.31);
  await c.aim(-2.65,-.318);
  await c.frame("tin",.079);
  const peal = await c.read(() => thief.adventures.game.threat.peal);
  assert.ok(peal,"the morsel missed the rim");
  await c.go(-1.871,.641);
  const grab = await c.use("wheel","round");
  assert.equal(grab.pinned,0);
  assert.deepEqual(grab.bag,["wheel"]);
  await c.go(-2.233,.694,{run:true});
  await c.go(-2.102,2.211);
  await c.go(0,2.53);
  await c.use("arch");
  await c.time(1.85);
  const o = await c.read(() => heists.find(e => e.type === "outcome").outcome);
  assert.equal(o.result,"home");
  assert.equal(o.food,9);
  assert.deepEqual(o.loot,["wheel"]);
  assert.equal((await c.sample()).id,"house");
  assert.equal(await c.read(() => localStorage.getItem("thief")),before);
}

module.exports = { tin };
