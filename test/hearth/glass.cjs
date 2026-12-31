// A real noisy theft. The two processes use only the player's controls,
// including a deliberate brass tap by the giant's feet to provoke a grab.
const assert = require("node:assert/strict");
const { together, navigatorFor } = require("./players.cjs");

async function glass(t) {
  const { a, b, advance, both } = t;
  const go = navigatorFor(a, advance), follow = navigatorFor(b, advance);
  await advance(12);
  await t.leaveFor("house");
  const pickup = async (c, id) => {
    const spot = await c.read(id => {
      const item = thief.hearth.model.finds.find(s => s.itemId === id && !s.owner);
      return [item.x, item.y, item.z];
    }, id);
    await c.face(spot);
    await advance(12);
    await c.key("e");
    await advance(12);
    assert.ok((await c.status()).goods.includes(id), id);
  };
  await go(.708, 2.3);
  await go(1.34, 2.3);
  await go(1.34, 1.56);
  await pickup(a, "wax");
  await go(1.34, 1.235);
  await go(.64, 1.225);
  await pickup(a, "brass_key");
  await a.key("i");
  await a.page.getByRole("button", { name: /^Bent brass key/ }).click();
  await a.button("pad");
  await a.locked();
  await advance(12);
  assert.deepEqual((await a.status()).goods, ["brass_key"]);
  assert.ok(await a.read(() => thief.hearth.model.cargo[0].padded));
  await a.key("i");
  await a.button("lay");
  await a.locked();
  await advance(12);
  assert.deepEqual((await a.status()).goods, []);
  await go(.748, .792);
  await follow(.84, 2.3);
  await follow(1.34, 2.3);
  const key = await b.read(() => thief.hearth.model.finds.find(f => f.itemId === "brass_key"));
  await follow(1.34, key.z + .121);
  await follow(key.x, key.z + .121);
  await b.aim(0, -.78);
  await advance(12);
  if (process.env.HEARTH_FRAMES?.includes("waxed")) await b.draw("waxed", 2);
  await pickup(b, "brass_key");
  await t.drop(b, 1);
  await advance(12);
  assert.ok(await b.read(() => thief.hearth.model.cargo[0].padded));
  console.log("Keeper spent beeswax. Visitor picked up the quiet key and reconnected.");

  // The visitor climbs onto the table and takes the far side of the jar.
  await follow(.114, 1.38);
  await follow(.095, .802);
  await follow(-1.395, .793);
  await follow(-1.39, .457);
  await follow(-1.075, .444);
  await follow(-1.075, -.2);
  await b.aim(-Math.PI / 2, -.306);
  await advance(18);
  assert.ok(Math.abs((await b.status()).y - .82) < .002);
  console.log("Visitor on the table.");

  // Walk up onto the giant's feet. The number of taps can vary with the
  // original seed and the room's sounds. Never set a position or an outcome.
  await go(.754, .11);
  await go(.784, -.866);
  await go(.31, -.865);
  for (let i = 0; i < 16 && (await a.status()).phase === "play"; i++) {
    await a.key("q");
    await advance(168);
  }
  assert.equal((await a.status()).phase, "caught", "The giant must actually catch the keeper");
  const waiting = await b.status();
  await b.down("w");
  await advance(22);
  await b.up("w");
  await advance(24);
  const ready = await b.status();
  assert.equal((await a.status()).phase, "caught");
  assert.ok(ready.x > waiting.x + .018);
  assert.equal(ready.clock, (await a.status()).clock);
  console.log("Stepped to the rim as the keeper was lifted (mm)", Math.round(1000 * (ready.x - waiting.x)));
  for (let i = 0; i < 18 && (await a.status()).phase === "caught"; i++) await advance(36);
  assert.equal((await a.status()).phase, "jar");
  await advance(245);
  assert.equal((await b.status()).phase, "play");
  assert.equal(await b.read(() => thief.hearth.views.guest.mode), "jar");
  await a.key("q");
  await advance(12);
  assert.equal(await b.read(() => document.querySelector("#thimble span")?.textContent), "Glass on the kitchen table");
  console.log("Keeper under glass. Guest view", await b.draw("glass", 3));
  await b.down("e");
  await advance(12);
  assert.equal(await a.read(() => thief.hearth.model.help), 1);
  assert.equal(await b.read(() => thief.hearth.model.help), 1);
  let pressed = false, high = 0, pushes = 0;
  const seen = [false, false, false];
  for (let i = 0; i < 280; ++i) {
    const [phase, cue, swing] = await a.read(() => {
      // live() deliberately omits the picture. Read the real prompt at
      // 20 Hz without asking the GPU to re-render the House on each packet.
      thief.hearth.before(thief.game.night.clock);
      thief.hearth.after();
      return [thief.game.mode, document.querySelector("#stitch kbd.press")?.textContent === "S", thief.game.night.swing];
    });
    if (phase !== "jar") break;
    high = Math.max(high, Math.abs(swing));
    seen.push(cue);
    const push = seen.shift();
    if (!pressed && push) { await a.down("s"); pressed = true; ++pushes; }
    if (pressed && !push) { await a.up("s"); pressed = false; }
    await advance(6);
  }
  if (pressed) await a.up("s");
  await b.up("e");
  await advance(12);
  assert.ok(pushes >= 3 && high > .28);
  for (const c of [a, b]) {
    assert.equal((await c.status()).phase, "play");
    assert.equal(await c.read(() => thief.game.night.broke), 1);
  }
  assert.deepEqual((await b.status()).goods, ["brass_key"]);
  assert.ok(await b.read(() => thief.game.body.hasSack));
  assert.equal(await a.read(() => thief.game.body.hasSack), false);
  assert.equal((await a.status()).clock, (await b.status()).clock);
  await both(c => c.check());
  console.log("PASS · wax, handoff, reconnect, real table climb, noisy grab, outside push and one escape", { pushes, high });
}

together(glass, { invitation: true }).catch(error => { console.error(error); process.exitCode = 1; });
