// Invite a second person, take the original kitchen route and spend precisely
// the value of a meal plus two finds. No warp, save edits or injected outcomes.
const assert = require("node:assert/strict");
const { together, navigatorFor } = require("./players.cjs");

async function supper(t) {
  const { a, b, advance, both } = t;
  const go = navigatorFor(a, advance), follow = navigatorFor(b, advance);
  await advance(12);
  await t.leaveFor("house");
  const pickup = async (id) => {
    const f = await a.read((id) => {
      const m = thief.hearth.model;
      const f = m.finds.find((s) => s.itemId === id) ?? thief.game.items.find((s) => s.name === id);
      return [f.x, f.y, f.z];
    }, id);
    await a.face(f);
    await advance(15);
    await a.key("e");
    await advance(id === "crust" ? 252 : 21);
    const carried = await a.read(() => thief.game.player.bag.map((it) => it.name));
    assert.ok([...(await a.status()).goods, ...carried].includes(id), id);
  };
  await go(.708, 2.3);
  await go(1.34, 2.3);
  await go(1.34, 1.56);
  await pickup("wax");
  await go(.963, 1.49);
  await pickup("copper_wire");
  await go(.113, 1.49);
  await go(.095, .802);
  // Climb the log, sack, bench and small chest to reach the table.
  await go(-1.395, .793);
  await go(-1.39, .457);
  await pickup("crust");
  console.log("A crust in the physical sack, two finds in the lining.");
  await go(-1.39, .795);
  await go(.08, .8);
  await go(.08, 1.44);
  await go(1.345, 1.44);
  await follow(.837, 2.3);
  await follow(1.34, 2.3);
  await follow(1.34, 1.863);
  await t.inspect(a, b, "supper", "crust");
  await t.drop(a, 0);
  await advance(12);
  assert.deepEqual(await a.read(() => thief.game.player.bag.map((it) => it.name)), ["crust"]);
  assert.deepEqual((await a.status()).goods, ["wax", "copper_wire"]);
  assert.deepEqual(await b.read(() => thief.game.player.bag.map((it) => it.name)), []);
  await follow(1.34, 2.3);
  await follow(.84, 2.3);
  await follow(.84, 2.612);
  await go(1.345, 2.30);
  await go(.72, 2.30);
  await go(.7, 2.62);
  for (const c of [a, b]) {
    assert.deepEqual(await c.read(() => thief.game.stash), ["crust"]);
    assert.equal(await c.read(() => thief.game.night.safe), 1);
  }
  await a.aim(.55, -.43);
  await a.down("e");
  await advance(148);
  await a.up("e");
  await advance(12);
  assert.equal(t.room.run, null);
  const [mine, theirs] = await both((c) => c.profile());
  assert.equal(mine.meals, 1);
  assert.equal(mine.chalk.served, 1);
  assert.equal(theirs.meals, 0);
  assert.equal(theirs.stock.lining.some(Boolean), false);
  assert.equal((await b.home()).meals, 1);
  assert.deepEqual(await b.read(() => {
    const { self, other } = thief.hearth.model.line;
    return [self.dust.id, self.dust.deep, other.dust.id, other.dust.deep];
  }), ["house", false, "house", true]);
  console.log("Shared food goal, one meal for the carrier.");
  await a.aim(-1.466, .01);
  await a.down("w");
  await advance(248);
  await a.up("w");
  await advance(36);
  assert.equal((await a.status()).focus, "hatch");
  await a.key("e");
  await advance(12);
  for (const name of ["Beeswax", "Copper wire"]) {
    await a.page.getByRole("button", { name: new RegExp("^" + name) }).first().click();
    await a.button("sell");
  }
  assert.equal((await a.profile()).coins, 3);
  await a.key("Escape");
  await a.locked();
  await a.face([1.539, .121, 3.919]);
  await advance(24);
  assert.equal((await a.status()).focus, "ticket");
  await a.draw();
  await advance(156);
  await a.draw("ticket", 2);
  assert.deepEqual(await a.read(() => {
    const root = thief.hearth.object, bill = root.getObjectByName("last receipt");
    return [bill.visible, bill.userData.number, bill.rotation.x > .5, root.getObjectByName("Change on the tray").count];
  }), [true, 2, true, 2]);
  await a.key("e");
  await advance(12);
  const slip = a.page.locator(".paper.slip");
  assert.match(await slip.innerText(), /Copper wire/);
  await a.page.locator('[data-action=receipt][data-id="1"]').click();
  assert.match(await slip.innerText(), /Beeswax/);
  assert.equal((await a.profile()).coins, 3);
  await slip.locator("[data-action=inspect-gear]").click();
  assert.equal(await a.page.locator("[data-action=buy]").isDisabled(), true);
  await a.page.locator("[data-action=meal]").check();
  await a.button("buy");
  await a.key("Escape");
  await a.locked();
  await advance(12);
  const p = await a.profile();
  assert.equal(p.coins, 0);
  assert.equal(p.meals, 0);
  assert.equal(p.receipts.length, 2);
  assert.deepEqual(p.equippedIds, ["felt_wraps"]);
  assert.deepEqual(await b.profile(), theirs);
  assert.deepEqual(await b.home(), await a.home());
  assert.equal((await b.home()).meals, 1);
  console.log("PASS · invitation, table climb, inspection, reconnect, shared supper, two sales, two receipts and a meal fitting");
}
together(supper, { invitation: true }).catch((error) => { console.error(error); process.exitCode = 1; });
