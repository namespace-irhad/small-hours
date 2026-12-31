// Choose departure equipment through the same public seam as Hearth. Every
// item comes from its position in the built scene. No inventory is granted.
const assert = require("node:assert/strict");

async function cargo(page, c) {
  const store = () => c.read(() => ["thief", "thief-away-v1"].map((key) => localStorage.getItem(key)));
  const before = await store();
  const start = async (id, equippedIds) => {
    const ok = await c.read(({ id, equippedIds }) => !!thief.adventures.enter({
      id, seed: 137, progression: { equippedIds },
    }), { id, equippedIds });
    assert.equal(ok, true);
    await c.time(1.05);
  };

  await start("cellar", ["false_bottom", "spool"]);
  await c.go(.24, 2.14);
  await c.use("wax");
  await page.keyboard.press("Tab");
  await c.time(.59);
  await c.frame("spring", .08);
  assert.equal(await c.read(() => thief.stash.over), "cork");
  assert.ok(await c.read(() => thief.stash.hand.distanceTo(thief.stash.right) < .152));
  await page.keyboard.press("e");
  await c.time(.62);
  assert.equal((await c.sample()).acting, "out");
  await c.frame("unpack", .068);
  await c.time(.73);
  assert.deepEqual((await c.sample()).bag, []);
  await page.keyboard.press("Tab");
  await c.time(.49);
  const at = await c.read(() => {
    const g = thief.adventures.game, wax = g.items.find((it) => it.cargo === "wax");
    return [wax.x, wax.y, wax.z, g.space.ground(wax.x, wax.y, wax.z)];
  });
  assert.equal(at[1], at[3]);
  assert.ok(Math.hypot(at[0] - .307, at[2] - 2.038) > .05);
  assert.deepEqual((await c.use("wax")).bag, ["wax"]);
  await c.go(0, 2.266);
  await c.go(-2.154, 2.266);
  await c.go(-2.154, .153);
  await c.go(-1.366, .155);
  await c.go(-1.364, -.261, { low: true });
  await c.use("red_thread");
  await c.go(-1.365, .154, { low: true });
  await c.go(-2.154, .148);
  await c.go(-2.154, 2.475);
  await c.aim(Math.PI, -.035);
  await c.frame("west", .072);
  await c.use("west");
  assert.deepEqual(await c.read(() => thief.adventures.current.outcome.extracted.map((i) => i.itemId)),
    ["wax", "red_thread"]);
  await c.time(1.8);

  await start("attic", ["felt_wraps"]);
  await c.go(0, .93);
  await c.aim(0, .03);
  await c.read(() => {
    const h = thief.adventures.game.threat;
    for (let i = 0; i < 180 && h.near > 1.1; i++) thief.live(1 / 60);
  });
  await page.mouse.down(); await page.mouse.up();
  await c.time(.829);
  await c.frame("throw", .071);
  await c.time(.078);
  await c.frame("impact", .098);
  await c.time(1.315);
  assert.ok(await c.read(() => {
    const g = thief.adventures.game, h = g.threat;
    return g.body.crumbs === 2 && h.connected && h.active && h.head.z < .43 && !h.strike && !g.pinned;
  }));
  await c.go(0, 1.972, { run: true });
  await c.go(-.821, 2.129);
  await c.go(-.844, 1.511);
  await c.use("wax");
  await c.go(-.872, 1.41);
  await c.use("cheese");
  await page.keyboard.press("Tab");
  await c.time(.61);
  await c.frame("wraps", .08);
  assert.equal(await c.read(() => thief.adventures.game.keep.open), 1);
  assert.ok(await c.read(() => thief.stash.hand.distanceTo(thief.stash.right) < .152));
  await page.keyboard.press("Tab"); await c.time(.51);
  await c.go(-.841, 2.145); await c.go(0, 2.51);
  await c.use("arch");
  assert.equal(await c.read(() => thief.adventures.current.outcome.food), 4);
  await c.time(1.76);
  assert.equal((await c.sample()).id, "house");
  assert.deepEqual(await store(), before);
}

async function thread(page, c) {
  const before = await c.read(() => [localStorage.thief, localStorage["thief-away-v1"]]);
  for (const id of ["cellar", "attic"]) {
    const sea = id === "cellar";
    assert.ok(await c.read((id) => !!thief.adventures.enter({
      id, seed: 137, progression: { equippedIds: ["spool"] },
    }), id));
    await c.time(1.05);
    if (sea) {
      await c.go(0, -1.51);
      await c.use("tide_ring");
      await c.go(-.243, -1.55);
    } else {
      await c.go(-.22, 2.018); await c.use("iris"); await c.go(0, 1.87);
      await c.go(0, -1.849); await c.go(1.16, -1.766);
      await c.use("sun_crumb"); await c.go(.57, -1.7);
    }
    await c.use("gangway");
    assert.ok(await c.read(() => thief.adventures.game.level.shortcut.active));
    await c.aim(sea ? 2.76 : 3.03, sea ? -.62 : -.495);
    await c.frame(null,.067);
    await c.time(.102);
    await c.frame(sea ? "stitch" : "brace",.064);
    const x = sea ? -.387 : .49;
    await c.go(x, sea ? -1.48 : -1.51);
    await c.go(x, sea ? -.84 : -.701);
    await c.aim(Math.PI, sea ? -.32 : -.22);
    await c.frame(sea ? "taut" : "span",.09);
    const end = await c.go(x, sea ? .14 : 1.52);
    assert.equal(end.y, sea ? .326 : .655);
    assert.equal(await c.read(() => {
      const g = thief.adventures.game;
      return g.space.surface(g.player);
    }), "cloth");
    await c.go(x, sea ? 1.6 : 2.04, { run: true });
    await c.go(0, 2.51, { run: true }); await c.use("arch");
    const outcome = await c.read(() => thief.adventures.current.outcome);
    assert.equal(outcome.result, "home");
    assert.deepEqual(outcome.clues, [sea ? "tide_ring" : "sun_crumb"]);
    await c.time(1.81);
  }
  assert.deepEqual(await c.read(() => [localStorage.thief, localStorage["thief-away-v1"]]), before);
}

module.exports = { cargo, thread };
