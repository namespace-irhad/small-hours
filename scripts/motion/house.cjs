// Capture the self-contained game using its existing test API. The cameras
// below are fixed at thief height and don't affect the simulation or its AI.
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { openPage } = require("./browser.cjs");

async function loadRooms(page) {
  await page.waitForFunction(() => window.thief?.ready, undefined, { polling: 250 });
  await page.evaluate(async () => {
    const { house } = window.thief;
    let frame, id;
    // The normal game frame pumps the streaming queue. Manual mode does
    // not, and waiting on house.rest without pumping stalls the loader.
    const pump = () => {
      house.some(6);
      frame = requestAnimationFrame(pump);
    };
    try {
      pump();
      const fail = new Promise((_, reject) => {
        id = setTimeout(() => reject(Error("Room loading timed out")), 120000);
      });
      await Promise.race([house.rest, fail]);
    } finally {
      clearTimeout(id);
      cancelAnimationFrame(frame);
    }
  });
}

async function frame(page, options) {
  const result = await page.evaluate(({ start = false, dt, skip, count = 1, camera }) => {
    const { game, renderer, picture, house, walker } = window.thief;
    if (start) thief.begin();
    thief.free = camera ?? null;
    for (let i = 0; i < Math.round(skip * 60); i++) thief.live(1 / 60);
    picture.forget();
    for (let i = 0; i < count; i++) thief.step(dt);
    const w = game.walker;
    return {
      jpeg: renderer.domElement.toDataURL("image/jpeg", 0.91).split(",")[1],
      room: house.room, mode: game.mode, time: game.since, action: w.act,
      heading: w.heading, x: w.x, z: w.z, light: walker.light.position.toArray(),
      palm: walker.palm(walker.light.position.clone()).toArray(),
    };
  }, options);
  const { jpeg, ...report } = result;
  assert.equal(report.mode, "play");
  assert.ok([...report.light, ...report.palm].every(Number.isFinite));
  assert.ok(jpeg.length > 10000, "Unexpectedly small game image");
  return { report, image: Buffer.from(jpeg, "base64") };
}

async function checkHouse(file, folder, after) {
  if (folder) await mkdir(folder, { recursive: true });
  await openPage(file, async page => {
    await loadRooms(page);
    async function capture(name, settings) {
      const { report, image } = await frame(page, settings);
      if (folder) await writeFile(join(folder, name + ".jpg"), image);
      console.log(name, JSON.stringify(report));
      assert.equal(report.room, name);
      return report;
    }
    const hall = await capture("hall", {
      start: true, dt: 0.1, count: 8, skip: 15.3,
      camera: { at: [-3.12, 0.186, 1.12], to: [-3.1, 0.94, -1.4] },
    });
    assert.ok(Math.abs(hall.x + 3.117) < 0.02 && Math.abs(hall.z + 1.42) < 0.04);
    // Preserve the 60 Hz simulation path between the two camera positions.
    await page.evaluate(() => {
      for (let i = 0; i < 234; i++) thief.live(1 / 60);
      thief.live(1 / 30);
    });
    const pantry = await capture("pantry", {
      dt: 1 / 30, skip: 25.4,
      camera: { at: [-5.55, 0.175, 2.26], to: [-3.69, 0.89, 2.54] },
    });
    assert.equal(pantry.action, "listen");
    assert.ok(Math.abs(pantry.x + 3.659) < 0.02 && Math.abs(pantry.z - 2.542) < 0.02);

    // A key arrives at the original listener. Measure simulation frames, not
    // physical keyboard-to-display latency or graphics throughput.
    await page.evaluate(() => { thief.free = null; });
    await page.keyboard.down("w");
    const input = await page.evaluate(() => {
      const { game } = thief;
      const start = game.since;
      const { x, z } = game.player;
      thief.live(1 / 60);
      return {
        z: thief.input.z, elapsed: game.since - start,
        distance: Math.hypot(game.player.x - x, game.player.z - z),
        speed: game.player.speed,
      };
    });
    await page.keyboard.up("w");
    console.log("first update", JSON.stringify(input));
    assert.equal(input.z, -1);
    assert.ok(input.elapsed > 0 && input.elapsed <= 0.0251);
    assert.ok(input.speed > 0);
    if (after) await after(page, folder);
  }, { query: "?manual&test&seed=18", width: 640, height: 360, timeout: 180000 });
}

module.exports = { loadRooms, frame, checkHouse };
if (require.main === module) {
  checkHouse(process.argv[2] || "Small-Hours.html", process.argv[3]).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
