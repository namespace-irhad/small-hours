// One page, no query, no manual clock or injected control state. Read the
// normal frame loop and use keyboard and relative mouse events for both
// departures. Keep the queue, simulation and display measurements separate.
const assert = require("node:assert/strict");
const path = require("node:path");

async function live(page, output) {
  const wait = (condition, value) => page.waitForFunction(condition, value, { timeout: 240000 });
  const snapshot = () => page.evaluate(() => {
    const b = thief.adventures, p = b.game.player;
    return { title: thief.title.mode, where: b.id, tick: b.game.tick,
      hint: document.getElementById("say").textContent, yaw: p.yaw, z: p.z,
      pointer: !!document.pointerLockElement, sack: b.game.body.hasSack };
  });
  const capture = async (name) => {
    if (output) await page.screenshot({ path: path.join(output, name + ".jpg"), quality: 92 });
  };
  await page.evaluate(() => {
    window.queue = [];
    window.trips = [];
    thief.adventures.onEvent((e) => {
      if (e.type === "return") trips.push([e.destination, e.outcome.result, e.actorId]);
    });
    addEventListener("keydown", (e) => {
      if (!["KeyW", "KeyS"].includes(e.code) || e.repeat) return;
      const t = performance.now(), b = thief.adventures, p = b.game.player;
      const sample = { id: b.id, key: e.code, queue: Math.round(t - e.timeStamp), response: null };
      const { x, z } = p;
      function check() {
        const dt = performance.now() - t;
        if (Math.hypot(p.x - x, p.z - z) > 0.0001) sample.response = Math.round(dt);
        else if (dt < 20000) requestAnimationFrame(check);
      }
      queue.push(sample);
      requestAnimationFrame(check);
    });
  });
  const opening = await snapshot();
  assert.equal(opening.title, "lie");
  assert.equal(opening.where, "house");
  assert.equal(await page.evaluate(() => location.search), "");
  console.log("live title", opening);
  await page.keyboard.press("Enter");
  await wait(() => thief.title.mode === "play" && document.pointerLockElement);
  await page.mouse.move(0, 0);
  await page.keyboard.down("w");
  await wait(() => thief.game.player.z < 2.395);
  await page.keyboard.up("w");
  await wait(() => thief.game.player.speed < 0.025);
  console.log("live doors", await snapshot());
  await capture("live-doors");
  const record = await page.evaluate(() => localStorage.getItem("thief"));
  for (const [id, title] of [["cellar", "The Standing Sea"], ["attic", "The Noon Foundry"]]) {
    if (id === "attic") {
      const shift = await page.evaluate(() => {
        const p = thief.game.player;
        const yaw = Math.atan2(p.x - 0.855, p.z - 2.226);
        return Math.round((thief.input.yaw - yaw) / thief.input.speed);
      });
      await page.mouse.move(shift, 0, { steps: Math.ceil(Math.abs(shift) / 200) });
    }
    await wait((t) => {
      const e = document.getElementById("say");
      return +e.style.opacity > 0 && e.textContent.endsWith(t);
    }, title);
    await page.keyboard.press("e");
    await wait((id) => thief.adventures.id === id && thief.adventures.game.tick > 125, id);
    console.log("live departure", await snapshot());
    await capture("live-" + id);
    await page.keyboard.down("s");
    await wait(() => thief.adventures.game.player.z > 2.466);
    await page.keyboard.up("s");
    await wait(() => thief.adventures.game.intent?.action === "return");
    await page.keyboard.press("e");
    await wait(() => thief.adventures.id === "house");
    assert.equal((await snapshot()).sack, true);
  }
  assert.equal(await page.evaluate(() => localStorage.getItem("thief")), record);
  const { trips, queue } = await page.evaluate(() => ({ trips, queue }));
  assert.deepEqual(trips, [["cellar", "retreat", "solo"], ["attic", "retreat", "solo"]]);
  assert.equal(queue.length, 3);
  assert.ok(queue.every((s) => Number.isFinite(s.response)));
  console.log("PASS plain URL", JSON.stringify({ trips, inputMilliseconds: queue }));
}

module.exports = { live };
