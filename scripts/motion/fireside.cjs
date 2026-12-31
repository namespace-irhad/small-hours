// Rehearse through the actual HTML. Staging puts the thief on the flags and
// sends one loud sound to the rules. The real clock decides when the eyes
// open, the arm locks, the thief is caught and the camera follows the lift.
const assert = require("node:assert/strict");
const { writeFile, mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { openPage } = require("./browser.cjs");
const { loadRooms } = require("./house.cjs");

async function fireside(file, folder, { baseline = false } = {}) {
  if (folder) await mkdir(folder, { recursive: true });
  await openPage(file, async page => {
    await loadRooms(page);
    await page.evaluate(() => {
      const { game, input, figure } = thief;
      thief.begin();
      thief.live(1 / 120);
      Object.assign(game.player, { x: -0.43, y: 0, z: -1.28, vx: 0, vy: 0, vz: 0, grounded: true });
      input.yaw = -2.32;
      input.pitch = 0.64;
      figure.forget();
    });
    const events = [];
    async function picture(name) {
      const { jpeg, ...v } = await page.evaluate(name => {
        const { game, monster, renderer, camera } = thief;
        const m = game.monster, dt = 1 / 60;
        const when = {
          sleeping: () => game.since > 1.5,
          awake: () => m.eyes > 0.95 && m.wake > 0.62,
          hover: () => m.phase === "hover" && m.arm.t > 0.15,
          captured: () => m.grabbed,
          lifted: () => m.grabbed && game.since > 1.93,
        }[name];
        const sounds = [];
        let i = 0;
        function hear() { for (const event of game.events) sounds.push(event.type); }
        if (name === "awake") m.hear(1.8, game.player);
        while (!when() && i++ < 350) { thief.live(dt); hear(); }
        const where = camera.position.clone(), h = m.hands.left;
        const gap = monster.palmWorld("left", where).distanceTo(h) * 1000;
        thief.picture.forget();
        thief.step(dt);
        hear();
        const view = camera.getWorldDirection(where), toHead = monster.headWorld(where.clone()).sub(camera.position);
        return {
          jpeg: renderer.domElement.toDataURL("image/jpeg", 0.92).split(",")[1],
          mode: game.mode, state: m.state, phase: m.phase, time: game.since, sounds, i, gap,
          camera: camera.position.toArray(), headAngle: view.angleTo(toHead) * 180 / Math.PI,
        };
      }, name);
      if (folder) await writeFile(join(folder, name + ".jpg"), Buffer.from(jpeg, "base64"));
      events.push(...v.sounds);
      console.log(name, JSON.stringify(v));
      assert.ok(v.i < 350, "Did not reach " + name);
      assert.ok(jpeg.length > 10000 && v.camera.every(Number.isFinite));
      return v;
    }
    assert.equal((await picture("sleeping")).state, "sleep");
    assert.equal((await picture("awake")).state, "search");
    assert.equal((await picture("hover")).phase, "hover");
    const hit = await picture("captured");
    assert.equal(hit.mode, "caught");
    const lifted = await picture("lifted");
    assert.equal(lifted.mode, "caught");
    assert.ok(events.includes("slap") && events.includes("caught"));
    if (!baseline) {
      assert.ok(hit.gap < 15);
      assert.ok(lifted.headAngle < 26);
    }
  }, { width: 704, height: 396, query: "?manual&test&seed=18", timeout: 180000 });
}
module.exports = { fireside };
if (require.main === module) {
  fireside(process.argv[2] || "Small-Hours.html", process.argv[3], { baseline: process.argv.includes("--baseline") }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
