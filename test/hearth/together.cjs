// Two real clients. One closed loop through the original kitchen and back.
// All distances are elapsed keyboard holds, never position injections.
const assert = require("node:assert/strict");
const { together } = require("./players.cjs");

async function chalkPlan({ a, b, both }) {
  // Independent copies of the sheet stay open as the other marks it.
  const before = await both(c => c.profile());
  await both(async c => {
    await c.key("i");
    await c.page.locator("[data-action=panel][data-id=book]").click();
    await c.button("trace");
    await c.page.locator(".write").click();
    assert.equal(await c.page.locator(".sheet.aiming").count(), 1);
  });
  // Keep the keyboard cross by the wick. The visitor circles a spot
  // freehand in the top of the Kitchen, using the actual rotated sheet.
  await a.key("Enter");
  const page = b.page.locator(".sheet");
  const box = await page.boundingBox();
  await page.click({ position: { x: Math.round(box.width * .7), y: Math.round(box.height * .4) } });
  const [keeper, visitor] = await both(async c => {
    await c.wait(() => !!thief.hearth.model.planMarks.b && !!thief.hearth.model.planMarks.a);
    assert.match(await c.page.locator(".signs").textContent(), /Wick.*Kitchen/);
    return c.read(() => thief.hearth.model.planMarks);
  });
  assert.deepEqual(keeper, visitor);
  assert.deepEqual(keeper.a, [65, 255]);
  assert.deepEqual(before, await both(c => c.profile()));
  await a.draw("marks", 0);
  await both(async c => { await c.key("Escape"); await c.locked(); });
  return keeper;
}

together(async (t) => {
  const { a, b, both, host, joinRoom, pin, leaveFor, advance, drop } = t;
  const code = await host();
  await joinRoom(code);
  await advance(12);
  assert.ok((await a.status()).peer && (await b.status()).peer);
  await b.aim(1.25);
  await a.aim(-1.92, -.37);
  await advance(18);
  await b.key("q");
  await advance(12);
  assert.equal(await a.page.locator("#thimble").isVisible(), false);
  assert.ok(await a.read(() => thief.scene.getObjectByName("Two brass notes").children.some(r => r.visible)));
  assert.equal(await b.page.locator("#thimble").isVisible(), false);
  console.log("In the same burrow", await a.draw("company", 2));
  assert.ok(await a.read(() => thief.hearth.object.getObjectByName("Company").visible));
  if (process.argv.includes("--call")) {
    await leaveFor("house");
    await answer(t);
    console.log("PASS · a knock at the desk, one tug towards home and a survivor at the wick");
    return;
  }
  const marks = await chalkPlan(t);
  await pin(a, "house");
  await advance(36);
  assert.equal(t.room.run, null);
  assert.equal((await b.status()).votes.a, "house");
  // A player can lift a pin from the desk.
  await pin(a, "house");
  await advance(12);
  assert.equal((await b.status()).votes.a, "");
  await leaveFor("house");
  assert.equal(await a.page.locator("#thimble").isVisible(), false);
  const token = t.room.run.token;
  const clock = async () => {
    const [av, bv] = await both((p) => p.read(() => {
      const g = thief.game;
      return [g.night.clock, g.monster.arousal, g.monster.heard?.x, g.walker.x, g.walker.z, g.walker.alert];
    }));
    assert.deepEqual(av, bv);
    return av[0];
  };
  assert.ok(await clock() < .2);
  await b.down("m");
  await b.draw("plan");
  assert.equal(await b.page.locator("#folded").isVisible(), true);
  await b.up("m");
  assert.equal(await b.page.locator("#folded").isVisible(), false);
  console.log("Match and release the pins. Both entered the same House night");

  async function walk(frames, key, visitorOnly = false) {
    const run = (fn) => visitorOnly ? fn(b) : both(fn);
    if (key) await run((c) => c.down(key));
    await advance(2 * frames);
    if (key) await run((c) => c.up(key));
  }
  await walk(40, "a", true);
  await walk(40);
  await walk(125, "w");
  await walk(228, "d");
  await walk(208, "w");
  await both((c) => c.aim(0, -.78));
  await walk(20);
  await both((c) => c.key("e"));
  await walk(13);
  assert.deepEqual((await a.status()).goods, ["wax"]);
  assert.deepEqual((await b.status()).goods, []);
  assert.equal((await a.profile()).stock.lining.some(Boolean), false);
  assert.equal((await b.profile()).stock.lining.some(Boolean), false);
  for (const p of [a, b]) assert.equal(await p.read(() => thief.hearth.model.finds[0].owner), "a");
  const before = await clock();
  console.log("One wax, no banked finds, both clocks at", before);

  await drop(a, 0);
  await advance(12);
  assert.deepEqual(await a.read(() => thief.hearth.model.planMarks), marks);
  assert.equal(t.room.run.token, token);
  assert.deepEqual((await a.status()).goods, ["wax"]);
  assert.ok(await clock() > before);
  await a.key("i");
  assert.equal((await a.status()).menu, true);
  assert.equal(await a.page.locator("[data-action=sell]").count(), 0);
  await a.button("lay");
  await a.locked();
  await advance(14);
  assert.deepEqual((await a.status()).goods, []);
  for (const c of [a, b]) {
    const { owner, version } = await c.read(() => thief.hearth.model.finds[0]);
    assert.equal(owner, null);
    assert.equal(version, 1);
  }
  await b.key("e");
  await advance(14);
  assert.deepEqual((await b.status()).goods, ["wax"]);
  assert.equal(await a.read(() => thief.hearth.model.finds[0].owner), "b");
  console.log("Reconnected with cargo intact. A handover in the kitchen");

  await both((c) => c.aim(0, -.08));
  await walk(125, "s", true);
  await walk(24);
  await t.inspect(b, a, "sack");
  await both((c) => c.aim(0, -.08));
  await a.down("s");
  await advance(250);
  await a.up("s");
  await walk(78, "s");
  await walk(230, "a");
  await walk(104, "s");
  await both((c) => c.aim(.55, -.43));
  await walk(27);
  await walk(64, "e");
  await advance(12);
  assert.equal(t.room.run, null);
  const [keeper, visitor] = await both((p) => p.profile());
  assert.equal(visitor.stock.lining[0].itemId, "wax");
  assert.equal(keeper.stock.lining.some(Boolean), false);
  assert.equal(keeper.chalk.wins.house, 1);
  assert.equal(visitor.chalk.wins.house, 0);
  for (const profile of [keeper, visitor]) {
    assert.equal(profile.coins, 0);
    assert.equal(profile.voyages.length, 1);
    assert.equal(profile.wins.house, 1);
  }
  assert.deepEqual(await a.home(), await b.home());
  console.log("Separate receipts, personal lining, same burrow");

  await leaveFor("house");
  assert.notEqual(token, t.room.run.token);
  assert.equal((await b.profile()).stock.drawer[0].itemId, "wax");
  assert.equal((await a.status()).goods.length + (await b.status()).goods.length, 0);
  assert.ok(await clock() < .2);
  await b.aim(1.55, -.2);
  console.log("Second night", await b.draw("house", 2));
  await answer(t);
  for (const profile of await both((p) => p.profile())) assert.equal(profile.voyages.length, 2);
  assert.equal((await b.profile()).stock.drawer[0].itemId, "wax");
  console.log("PASS · two titles, real code, shared plan, shared Blood, contested find, reconnect, return, replay and a call home");
}).catch((e) => { console.error(e); process.exitCode = 1; });

async function answer(t) {
  const { a, b, advance, pin } = t;
  await b.key("i");
  await b.button("retreat");
  await b.button("confirm");
  await b.locked();
  await advance(18);
  assert.equal((await b.status()).mode, "home");
  assert.equal((await a.status()).mode, "house");
  await a.aim(0, -.1);
  await a.down("w");
  await advance(204);
  await a.up("w");
  await advance(30);
  await a.key("q");
  await advance(18);
  assert.equal(await b.read(() => thief.hearth.model.pull?.id), "house");
  assert.equal(await b.page.locator("#thimble span").innerText(), "A knock at the desk");
  await pin(b, "house");
  await advance(18);
  assert.equal(await b.read(() => thief.hearth.model.pull), null);
  assert.equal(await a.page.locator("#thimble span").innerText(), "Towards home");
  assert.equal(t.room.count, 0);
  await a.down("s");
  await advance(204);
  await a.up("s");
  await a.aim(.55, -.43);
  await advance(30);
  await a.down("e");
  await advance(128);
  await a.up("e");
  await advance(12);
  assert.equal(t.room.run, null);
  assert.equal((await a.profile()).voyages.at(-1).result, "home");
  assert.equal((await b.profile()).voyages.at(-1).result, "retreat");
}
