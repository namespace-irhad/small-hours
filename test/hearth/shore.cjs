// Combined checkout only. Drive the actual browser bridge and relay through
// three crossings. These helpers use controls and read landmarks, no warps.
const assert = require("node:assert/strict");
const { together } = require("./players.cjs");

function traveller(c, advance) {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  async function go(x, z, dash = false) {
    const origin = await c.status();
    let active = false, running = false, stuck = 0, previous = Infinity;
    const diagnostic = (p) => "Going to " + [x, z] + " from " + JSON.stringify(p);
    for (let part = 0; part < 200; ++part) {
      const p = await c.status(), d = Math.hypot(x - p.x, z - p.z);
      assert.ok(p.mode === origin.mode && p.phase === "play" && !p.pinned, diagnostic(p));
      if (d < .024 && p.grounded && !p.climb) {
        if (active) await c.up("w");
        if (running) await c.up("ShiftLeft");
        if (!active && p.speed < .04) return;
        active = running = false;
        await advance(30);
        continue;
      }
      const heading = Math.atan2(p.x - x, p.z - z);
      if (Math.abs(wrap(p.yaw - heading)) > .008) await c.aim(heading, -.13);
      const fast = dash && d > .22;
      if (fast !== running) {
        if (fast) await c.down("ShiftLeft");
        else await c.up("ShiftLeft");
        running = fast;
      }
      if (!active) await c.down("w");
      active = true;
      if (Math.abs(d - previous) < .0001 && !p.climb && !p.stunned) ++stuck;
      else stuck = 0;
      assert.ok(stuck < 9, diagnostic(p));
      previous = d;
      // Stop a little short. His momentum will finish the step.
      const n = 120 * (d - (fast ? .18 : .015)) / (fast ? .62 : .21);
      await advance(Math.min(42, Math.max(4, Math.floor(n))));
    }
    assert.fail(diagnostic(await c.status()));
  }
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
  await keeper.escape();
  if ((await b.status()).mode !== "home") await visitor.escape("retreat");
  assert.equal((await a.profile()).stock.lining[0].itemId, "brass_key");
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
  await b.wait(() => thief.hearth.model.home.soldIds.includes("brass_key"));
  assert.equal((await a.profile()).coins, 5);
  assert.deepEqual(await b.profile(), guestBefore);
  assert.deepEqual(await a.home(), await b.home());
  await a.key("Escape");
  await a.locked();
  await advance(12);
  console.log("Sale visible to both, money private", await a.draw("echo", 2));
  await drop(b, 1);
  await advance(6);
  assert.deepEqual(await b.profile(), guestBefore);
  assert.deepEqual((await b.home()).soldIds, ["brass_key"]);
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
  await visitor.go(0, -1.51);
  await visitor.use("tide_ring");
  await visitor.go(.24, -1.55);
  await visitor.use("sluice");
  await visitor.go(0, -1.50);
  await visitor.escape();
  await advance(145);
  assert.equal((await a.profile()).voyages.at(-1).result, "caught");
  assert.deepEqual((await a.home()).clues, ["tide_ring"]);
  assert.deepEqual(await a.home(), await b.home());
  await pin(b, "lens");
  await advance(12);
  assert.deepEqual((await a.home()).seated, ["tide_ring"]);
  assert.equal((await b.status()).projection, 0);
  assert.equal((await a.home()).storyRevision, 2);
  assert.deepEqual((await b.profile()).home.clues, []);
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
  await advance(138);
  await a.aim(Math.PI, .08);
  const times = await both(async (c) => (await c.status()).projection);
  assert.ok(times[0] > 8 && times[0] === times[1]);
  assert.equal((await a.home()).storyRevision, 4);
  assert.deepEqual(await a.home(), await b.home());
  console.log("Two pieces fitted", await a.draw("memory", 2));
  await drop(a, 0);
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
  console.log("PASS · late join, sale, reconnect, sacrifice, two recovered memories, one shared projection and replay");
}

together(crossing).catch((e) => { console.error(e); process.exitCode = 1; });
