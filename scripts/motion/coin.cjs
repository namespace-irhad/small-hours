// In the built game, use a real E keydown to pick up the hall coin.
// Run the entire game step between selected captures. Omitting the last
// GPU draw on intermediate frames keeps this affordable with SwiftShader.
const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { openPage } = require("./browser.cjs");
const { loadRooms } = require("./house.cjs");

async function coin(file, folder, { crouch = false, far = false } = {}) {
  if (folder) await mkdir(folder, { recursive: true });
  await openPage(file, async page => {
    await loadRooms(page);
    await page.evaluate(far => {
      const { game, input, figure } = thief;
      thief.begin();
      thief.live(1 / 120);
      const it = game.items.find(i => i.name === "coin");
      Object.assign(game.player, { x: it.x, y: it.y, z: it.z - (far ? 0.115 : 0.069), yaw: Math.PI,
        pitch: -1, vx: 0, vy: 0, vz: 0, grounded: true });
      input.yaw = Math.PI;
      input.pitch = -1;
      figure.forget();
    }, far);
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
          low: game.body.low, held: p.bag.map(i => i.name), events, cpu,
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
    assert.equal((await go("approach", crouch ? 73 : 48)).near, "coin");
    await page.keyboard.down("e");
    assert.equal((await go("key", 1, false)).kind, "loot");
    await page.keyboard.up("e");
    await go("touch", 32);
    await go("lift", 17);
    await go("stow", 20);
    const rest = await go("release", 54);
    assert.deepEqual(rest.held, ["coin"]);
    if (crouch) await page.keyboard.up("Space");
  }, { width: 704, height: 396, query: "?manual&test&seed=18", timeout: 180000 });
}
module.exports = { coin };
if (require.main === module) coin(process.argv[2] || "Small-Hours.html", process.argv[3],
  { crouch: process.argv.includes("--crouch"), far: process.argv.includes("--far") })
  .catch(e => { console.error(e); process.exitCode = 1; });
