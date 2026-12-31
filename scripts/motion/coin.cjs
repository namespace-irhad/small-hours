// In the built game, use a real E keydown on the coin or a larger item.
// Run the entire game step between selected captures. Omitting the last
// GPU draw on intermediate frames keeps this affordable with SwiftShader.
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { openPage } = require("./browser.cjs");
const { loadRooms } = require("./house.cjs");

async function coin(file, folder, { crouch = false, far = false, take = "coin" } = {}) {
  const { thiefClips } = await import("./thief-clips.js");
  const clip = thiefClips[far ? "farCoin" : take];
  assert.ok(clip?.item && ["coin", "crock", "pie", "cover", "pot", "draw"].includes(take));
  if (folder) await mkdir(folder, { recursive: true });
  await openPage(file, async page => {
    await loadRooms(page);
    await page.evaluate(({ item, dx = 0, dz, pitch, yaw = dz < 0 ? Math.PI : 0 }) => {
      const { game, input, figure } = thief;
      thief.begin();
      thief.live(1 / 120);
      const it = game.items.find(i => i.name === item);
      Object.assign(game.player, { x: it.x + dx, y: it.y, z: it.z + dz, yaw, pitch,
        vx: 0, vy: 0, vz: 0, grounded: true });
      Object.assign(input, { yaw, pitch });
      figure.forget();
    }, clip);
    if (crouch) await page.keyboard.down("Space");
    async function go(tag, count, photo = true) {
      const { image, ...sample } = await page.evaluate(({ count, photo }) => {
        const { game, hands, figure, picture, renderer, camera } = thief;
        const p = game.player, events = [], cpu = [];
        const render = picture.render, dt = 1 / 60;
        const tick = () => {
          const start = performance.now();
          thief.step(dt);
          cpu.push(performance.now() - start);
          for (const e of game.events) events.push(e.type);
        };
        try {
          picture.render = () => {};
          for (let i = 0; i < count - (photo ? 1 : 0); i++) tick();
        } finally {
          picture.render = render;
        }
        if (photo) { picture.forget(); tick(); cpu.pop(); }
        const left = hands.bones.arm1_L, right = hands.bones.arm1_R;
        const center = left.clone().lerp(right, 0.5);
        const base = figure.at.chest.clone();
        base.set(0, 0.0228, -0.003).applyQuaternion(figure.q.chest).add(figure.at.chest);
        return {
          frame: game.since, mode: game.mode, near: game.near?.name, kind: p.act?.kind, phase: p.act?.t,
          low: game.body.low, carrying: p.carrying?.name, lidOff: game.goods.lidOff,
          held: p.bag.map(i => i.name), events, cpu,
          head: camera.position.toArray(), shoulderMM: center.distanceTo(base) * 1000,
          image: photo && renderer.domElement.toDataURL("image/jpeg", 0.91).split(",")[1],
        };
      }, { count, photo });
      if (folder && image) await writeFile(join(folder, tag + ".jpg"), Buffer.from(image, "base64"));
      const { cpu, ...data } = sample;
      cpu.sort((a, b) => a - b);
      console.log(tag, JSON.stringify({ ...data, cpuMedian: cpu[cpu.length >> 1], cpuMax: cpu.at(-1) }));
      assert.equal(data.mode, "play");
      if (photo) assert.ok(image.length > 10000 && data.head.every(Number.isFinite));
      return sample;
    }
    const small = take === "coin";
    assert.equal((await go("approach", crouch ? 73 : 48, small)).near, clip.item);
    await page.keyboard.down("e");
    assert.equal((await go("key", 1, false)).kind, small ? "loot" : "seize");
    if (take === "cover") {
      assert.equal((await go("turn", 35, false)).kind, "lid");
      await page.keyboard.up("e");
      await go("touch", 12);
      await go("slide", 21);
      assert.equal((await go("laid", 40)).lidOff, true);
    } else if (!small) {
      await page.keyboard.up("e");
      await go("touch", 35);
      assert.equal((await go("hold", 36)).carrying, clip.item);
      await page.keyboard.down("s");
      const back = await go("back", 27, take === "draw");
      await page.keyboard.up("s");
      assert.equal(back.carrying, clip.item);
      await go("settle", 10, false);
      await page.keyboard.down("e");
      const release = await go("release", 1, false);
      await page.keyboard.up("e");
      assert.equal(release.carrying, undefined);
      await go("lower", 16);
      await go("free", 40, false);
    } else {
      await page.keyboard.up("e");
      await go("touch", 32);
      await go("lift", 17);
      await go("stow", 20);
      const rest = await go("release", 54);
      assert.deepEqual(rest.held, ["coin"]);
    }
    if (crouch) await page.keyboard.up("Space");
  }, { width: 704, height: 396, query: "?manual&test&seed=18", timeout: 180000 });
}
module.exports = { coin };
if (require.main === module) coin(process.argv[2] || "Small-Hours.html", process.argv[3],
  { take: process.argv.find(arg => arg.startsWith("--take="))?.slice(7),
    crouch: process.argv.includes("--crouch"), far: process.argv.includes("--far") })
  .catch(e => { console.error(e); process.exitCode = 1; });
