// Combined checkout only. Drive the actual browser bridge and relay through
// three crossings. These helpers use controls and read landmarks, no warps.
const assert = require("node:assert/strict");
const { together, navigatorFor } = require("./players.cjs");

function traveller(c, advance) {
  const go = navigatorFor(c, advance);
  async function use(name) {
    const at = await c.read((name) => {
      const g = thief.adventures.game;
      const obj = [...g.items, ...g.level.exits, ...g.level.controls].find((it) => (it.cargo ?? it.name) === name);
      return [obj.x, obj.y, obj.z];
    }, name);
    await c.face(at);
    await advance(10);
    const p = await c.status();
    assert.equal(p.hand, name, JSON.stringify(p));
    await c.key("e");
    await advance(6);
    for (let i = 0; i < 20 && (await c.status()).act; ++i) await advance(24);
    assert.ok(!(await c.status()).act);
    console.log(c.name, name, (await c.status()).goods);
  }
  async function escape(expected = "home") {
    await go(0, 2.51, true);
    await use("arch");
    await advance(204);
    assert.equal((await c.status()).mode, "home");
    // An empty trip through the arch is a retreat in both heists.
    assert.equal((await c.profile()).voyages.at(-1).result, expected);
  }
  return { go, use, escape };
}

async function crossing(t) {
  const { a, b, advance, both, drop, pin } = t;
  const keeper = traveller(a, advance), visitor = traveller(b, advance);
  const code = await t.host();
  await advance(12, [a]);
  await t.leaveFor("cellar", [a]);
  await advance(73, [a]);
  const already = (await a.status()).clock;
  const handover = await a.read(() => !!thief.adventures.game.thrower);
  await t.joinRoom(code);
  await advance(12);
  assert.ok(already > .5);
  assert.equal((await a.status()).clock, (await b.status()).clock);
  console.log("Late arrival", already, (await b.status()).clock);
  await keeper.go(0, .72);
  await b.aim(0, -.12);
  await advance(6);
  console.log("Two on the salt", await b.draw("salt", 2));
  await keeper.go(.475, .48);
  await keeper.go(.477, -.228);
  await keeper.use("brass_key");
  assert.deepEqual((await a.status()).goods, ["brass_key"]);
  await keeper.go(.48, .225);
  await keeper.go(1.142, .058);
  await keeper.go(1.09, 1.64);
  await keeper.go(.65, 1.86);
  await t.inspect(a, b, "key", "brass_key");
  await drop(a, 0);
  await advance(12);
  assert.deepEqual((await a.status()).goods, ["brass_key"]);
  assert.deepEqual((await b.status()).goods, []);
  assert.equal((await a.status()).clock, (await b.status()).clock);
  await keeper.escape();
  if ((await b.status()).mode !== "home") await visitor.escape("retreat");
  assert.equal((await a.profile()).stock.lining[0].itemId, "brass_key");
  assert.ok(await a.read(() => !thief.stash.inspection || thief.hands.stash === thief.stash));
  assert.deepEqual((await b.home()).soldIds, []);
  const guestBefore = await b.profile();
  await a.aim(-1.466, .01);
  await a.down("w");
  await advance(248);
  await a.up("w");
  await advance(36);
  assert.equal((await a.status()).focus, "hatch");
  await a.key("e");
  await advance(12);
  await a.button("sell");
  assert.match(await a.page.locator(".slip").innerText(), /Bent brass key ×1/);
  assert.equal(await a.page.locator("[data-action=sell]").count(), 0);
  await b.wait(() => thief.hearth.model.home.soldIds.includes("brass_key"));
  assert.equal((await a.profile()).coins, 5);
  assert.deepEqual(await b.profile(), guestBefore);
  assert.deepEqual(await a.home(), await b.home());
  await a.page.locator("[data-action=panel][data-id=gear]").click();
  await a.page.locator("[data-action=inspect-gear][data-id=cord]").click();
  await a.page.locator("[data-action=wind][data-id=coins]").click();
  assert.equal((await a.profile()).coins, 2);
  assert.equal((await a.profile()).cord, true);
  await a.key("Escape");
  await a.locked();
  await advance(12);
  console.log("Sale visible to both, money private", await a.draw("echo", 2));
  await drop(b, 1);
  await advance(6);
  assert.deepEqual(await b.profile(), guestBefore);
  assert.deepEqual((await b.home()).soldIds, ["brass_key"]);
  await b.face([1.597, .237, 3.878]);
  await advance(6);
  await b.draw("echo-after-rejoin");
  assert.ok(await b.read(() => thief.hearth.object.getObjectByName("the wrong side").visible));
  assert.equal(await b.read(() => thief.hearth.object.getObjectByName("Change on the tray").visible), false);
  await a.aim(-1.466, .01);
  await a.down("s");
  await advance(248);
  await a.up("s");
  await advance(36);

  await t.leaveFor("cellar");
  for (const c of [a, b]) {
    const frozen = await c.read(() => thief.hearth.model.line.ticket.progression);
    assert.deepEqual(frozen.soldIds, ["brass_key"]);
    assert.deepEqual(frozen.clues, []);
    assert.equal(frozen.storyRevision, 0);
  }
  // The keeper is caught out on the flats. The other carrier can still
  // bring back the ring. Both see the same revision at the end.
  await keeper.go(0, 1.18);
  await a.key("f");
  await advance(6);
  assert.ok(await a.read(() => thief.hearth.model.cord === "lit" &&
    thief.adventures.root.getObjectByName("The way back").visible));
  assert.equal(await b.read(() => !!thief.adventures.root.getObjectByName("The way back")), false);
  await visitor.go(0, -1.51);
  await visitor.use("tide_ring");
  await visitor.go(.24, -1.55);
  await visitor.use("sluice");
  await visitor.go(0, -1.50);
  await visitor.escape();
  await advance(145);
  assert.equal((await a.profile()).voyages.at(-1).result, "caught");
  assert.equal((await a.profile()).cord, undefined);
  assert.deepEqual((await a.home()).clues, ["tide_ring"]);
  assert.deepEqual(await a.home(), await b.home());
  await pin(b, "lens");
  await advance(12);
  assert.deepEqual((await a.home()).seated, ["tide_ring"]);
  assert.equal((await b.status()).projection, 0);
  assert.equal((await a.home()).storyRevision, 2);
  assert.deepEqual((await b.profile()).home.clues, []);
  await advance(42);
  await b.draw("lift");
  const moving = await b.read(() => thief.hearth.object.getObjectByName("Tide ring").position.x);
  assert.ok(moving > -.116 && moving < 0, "ring should be on the arm · " + moving);
  await advance(142);
  console.log("Keeper caught, visitor carried the ring");

  await t.leaveFor("attic");
  const heads = async () => {
    const [one, two] = await both((c) => c.read(() => {
      const g = thief.adventures.game, h = g.threat.head;
      return [g.night.clock, g.open("iris"), g.changed, h.x, h.y, h.z, g.threat.strike];
    }));
    assert.deepEqual(one, two);
    return one;
  };
  await keeper.go(-.22, 2.018);
  await keeper.use("iris");
  assert.ok((await heads())[1]);
  await keeper.go(0, 1.87);
  await keeper.go(0, -1.849);
  await keeper.go(1.16, -1.766);
  await keeper.use("sun_crumb");
  await keeper.go(0, -1.831);
  await keeper.go(-.31, -1.56);
  await keeper.use("wick");
  await keeper.go(0, -1.52);
  if ((await b.status()).mode === "attic") assert.ok((await heads())[2]);
  await keeper.escape();
  if ((await b.status()).mode !== "home") await visitor.escape("retreat");
  assert.equal(t.room.run, null);
  assert.deepEqual((await b.home()).clues, ["tide_ring", "sun_crumb"]);
  assert.deepEqual((await a.profile()).home.clues, ["tide_ring", "sun_crumb"]);
  await b.aim(2.77, .06);
  await pin(a, "lens");
  await advance(246);
  await a.aim(Math.PI, .08);
  const times = await both(async (c) => (await c.status()).projection);
  assert.ok(times[0] > 8 && times[0] === times[1]);
  assert.equal((await a.home()).storyRevision, 4);
  assert.deepEqual(await a.home(), await b.home());
  console.log("Two pieces fitted", await a.draw("memory", 2));
  for (const name of ["Tide ring", "Crumb of sun"]) {
    const item = await a.read(id => {
      const o = thief.hearth.object.getObjectByName(id);
      return [o.visible, o.position.x, o.position.y, o.rotation.x];
    }, name);
    assert.deepEqual(item, [true, 0, 0, 0]);
  }
  await drop(a, 2);
  await advance(24);
  assert.deepEqual(await a.home(), await b.home());
  assert.equal((await a.profile()).home.storyRevision, 4);
  const other = await b.profile();
  assert.deepEqual([other.coins, other.soldIds, other.receipts, other.home.storyRevision], [0, [], [], 0]);
  await advance(1320);
  assert.equal((await b.status()).projection, 0);
  await pin(b, "lens");
  await advance(12);
  assert.ok((await a.status()).projection > 10);
  assert.equal((await a.home()).storyRevision, 4);
  assert.equal(await a.read(() => JSON.parse(localStorage["thief-hearth"]).home.storyRevision), 4);
  // A fourth crossing after both settings are fitted. Use the original E
  // control over the centre of the physical pile. The second actor must see
  // the lift before they can claim the find at its actual landing.
  if (handover) await landing(t);
  console.log("PASS · late join, sale, reconnect, sacrifice, two recovered memories, one shared projection and replay");
}


// A measurement on the rendered mesh, including the visitor's second skeleton.
// Compare to the boards under this landing. The House floor lies below them.
async function sole(actor, other) {
  const below = await actor.read((peer) => {
    const root = peer ? thief.hearth.visitor : thief.figure.object;
    const g = peer ? thief.hearth.views.guest : thief.adventures.game, p = g.player;
    const board = g.footing.ground(p.x, p.z, p.y);
    let mesh;
    root.traverse(o => { if (o.geometry?.userData.shoes) mesh = o; });
    if (!mesh) return null;
    const q = thief.camera.position.clone();
    let y = Infinity;
    for (let i = 0; i < mesh.geometry.attributes.position.count; ++i) {
      mesh.getVertexPosition(i, q).applyMatrix4(mesh.matrixWorld);
      y = Math.min(y, q.y);
    }
    return { board, sole: y, error: 1000 * (y - board) };
  }, other);
  if (!below) return;
  console.log(actor.name, "lower shoe, from the boards (mm)", below.error.toFixed(2));
  assert.ok(Math.abs(below.board - .016) < .001, JSON.stringify(below));
  assert.ok(Math.abs(below.error) < 5, JSON.stringify(below));
}

async function landing(t) {
  const { a, b, advance, both } = t;
  const keeper = traveller(a, advance), visitor = traveller(b, advance);
  await t.leaveFor("cellar");
  await keeper.go(.24, 2.14);
  await keeper.use("wax");
  await keeper.go(0, 2.22);
  await a.aim(0, -.25);
  await b.face([0, .112, 2.22]);
  await a.key("Tab");
  await advance(80);
  await a.draw("open-wax", 2);
  await sole(a, false);
  assert.equal(await a.read(() => thief.stash.over), "cork");
  await a.key("e");
  await advance(69);
  assert.equal((await a.status()).act, "out");
  assert.equal(await b.read(() => thief.hearth.views.guest.player.act.kind), "out");
  await b.draw("unclip", 2);
  await sole(b, true);
  await advance(112);
  assert.deepEqual((await a.status()).goods, []);
  await a.key("Tab");
  await advance(58);
  const [seat, floor] = await both(c => c.read(() => {
    const w = thief.adventures.game.items.find(i => i.cargo === "wax");
    return [w.x, w.y, w.z, w.away];
  }));
  assert.deepEqual(seat, floor);
  assert.ok(!seat[3]);
  await visitor.go(seat[0], seat[2] + .075);
  await visitor.use("wax");
  await visitor.escape();
  if ((await a.status()).mode !== "home") await keeper.escape("retreat");
  assert.deepEqual((await b.profile()).voyages.at(-1).goods, ["wax"]);
  assert.deepEqual((await a.profile()).voyages.at(-1).goods, []);
  console.log("Sack on the sill · from the keeper's open sack to the visitor's lining");
}

const short = process.argv.includes("--landing");
together(short ? landing : crossing, { invitation: short }).catch((e) => { console.error(e); process.exitCode = 1; });
