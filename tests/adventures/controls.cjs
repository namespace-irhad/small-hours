// Playwright controls for an unmodified, built Small-Hours.html opened
// with the game's manual clock. Only real keys and pointer movements drive
// the thief. Skip between pictures with live(), the same update as play.js.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function controls(page, output, report = console.log) {
  let px = 0, py = 0;
  const read = (f, arg) => page.evaluate(f, arg);
  const sample = () => read(() => {
    const b = thief.adventures, g = b.game, p = g.player;
    return {
      id: b.id, tick: g.tick, mode: g.mode, title: thief.title.mode,
      x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, speed: p.speed,
      grounded: p.grounded, climbing: !!p.climbing, acting: p.act?.kind,
      hand: g.near?.cargo ?? g.intent?.name ?? g.intent?.action,
      threat: g.threat?.kind, active: g.threat?.active, warning: g.threat?.warning,
      load: p.load, hasSack: g.body.hasSack, pinned: g.pinned, bag: p.bag.map((i) => i.cargo),
      keys: { yaw: thief.input.yaw, pitch: thief.input.pitch, gain: thief.input.speed },
    };
  });
  const time = (seconds) => read((s) => {
    for (let i = 0; i < Math.round(60 * s); i++) {
      if (thief.title.mode !== "play") thief.title.update(1 / 60);
      thief.live(1 / 60);
    }
  }, seconds);
  async function frame(name, dt = 1 / 60) {
    const profile = name && process.env.COUNT_DRAWS;
    const { stats, url } = await read(profile ? require("./profile.cjs").frameCost : ({ dt, keep }) => {
      const r = thief.renderer;
      thief.step(dt);
      const { calls, triangles, frame } = r.info.render;
      return {
        stats: { frame, calls, triangles, ...r.info.memory },
        url: keep && r.domElement.toDataURL("image/jpeg", 0.92),
      };
    }, { dt, keep: !!(output && name), detail: profile === "detail" });
    if (url) fs.writeFileSync(path.join(output, name + ".jpg"), Buffer.from(url.split(",")[1], "base64"));
    if (name) report(name, profile ? JSON.stringify(stats) : stats);
    return stats;
  }
  async function locked() {
    await page.waitForFunction(() => document.pointerLockElement === thief.renderer.domElement, null, { timeout: 12000 });
    // Pointer lock reports its first relative motion from a new origin.
    await page.mouse.move(px, py);
  }
  async function rise() {
    assert.equal((await sample()).title, "lie");
    await page.keyboard.press("Enter");
    await locked();
    await time(1.6);
    await frame(null);
    await time(1.1);
    const p = await sample();
    assert.equal(p.title, "play");
    assert.ok(p.hasSack, "the original rise must take his sack");
  }
  async function aim(yaw, pitch = -0.16) {
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (let i = 0; i < 3; i++) {
      const { keys: k } = await sample();
      const x = Math.round(-wrap(yaw - k.yaw) / k.gain), y = Math.round((k.pitch - pitch) / k.gain);
      if (!x && !y) break;
      // Browser events above 300 pixels are rejected by the original game.
      px += x;
      py += y;
      await page.mouse.move(px, py, { steps: Math.ceil(Math.max(Math.abs(x), Math.abs(y)) / 220) });
    }
    await time(1 / 60);
    const p = await sample();
    assert.ok(Math.abs(wrap(p.keys.yaw - yaw)) < 0.005, "lost horizontal mouse control");
    assert.ok(Math.abs(p.keys.pitch - pitch) < 0.006, "lost vertical mouse control");
  }
  async function face(at) {
    const p = await sample();
    const yaw = Math.atan2(p.x - at.x, p.z - at.z);
    const pitch = Math.atan2(at.y - p.y - 0.165, Math.hypot(at.x - p.x, at.z - p.z));
    await aim(yaw, Math.max(-1.44, Math.min(1.44, pitch)));
  }
  async function go(x, z, { run = false, low = false, pitch = -0.15 } = {}) {
    const close = (p) => Math.hypot(p.x - x, p.z - z) < 0.024;
    const start = await sample();
    for (let part = 0; part < 6; part++) {
      const p = await sample();
      if (p.id !== start.id || p.mode !== "play" || p.title !== "play") break;
      if (p.grounded && !p.climbing && close(p)) return p;
      await aim(Math.atan2(p.x - x, p.z - z), pitch);
      if (low) await page.keyboard.down("Space");
      const fast = run && Math.hypot(p.x - x, p.z - z) > 0.22;
      if (fast) await page.keyboard.down("ShiftLeft");
      await page.keyboard.down("w");
      const result = await read(({ x, z, fast, id }) => {
        const b = thief.adventures, g = b.game, p = g.player;
        let last = Infinity, stale = 0;
        // A long approach, two flights of stairs and the final turn all fit.
        for (let i = 0; i < 60 * 60; i++) {
          thief.live(1 / 60);
          const d = Math.hypot(x - p.x, z - p.z);
          if (b.id !== id || g.mode !== "play" || g.pinned) return "lost";
          if (!p.climbing && p.grounded && d <= (fast ? 0.185 : Math.max(0.011, p.speed * 0.088))) return "close";
          // Keep pressing through the hesitation at a high drop. Lifting
          // W too early puts the thief back on his heels every time.
          stale = !p.climbing && !p.stunned && !g.edge && d >= last - 0.00001 ? stale + 1 : 0;
          if (stale > 22) return "reorient";
          last = d;
        }
        return "stuck";
      }, { x, z, fast, id: p.id });
      await page.keyboard.up("w");
      if (fast) await page.keyboard.up("ShiftLeft");
      if (low) await page.keyboard.up("Space");
      if (result === "lost" || result === "stuck") break;
      await time(0.32);
    }
    const p = await sample();
    assert.ok(close(p), `blocked going to ${x}, ${z} from ${JSON.stringify(start)} at ${JSON.stringify(p)}`);
    return p;
  }
  async function use(name, image) {
    const at = await read((name) => {
      const g = thief.adventures.game;
      const target = [...g.items, ...g.level.controls, ...g.level.exits]
        .find((it) => (it.cargo ?? it.name) === name);
      return target && { x: target.x, y: target.y, z: target.z };
    }, name);
    if (at) await face(at);
    const p = await sample();
    assert.equal(p.hand, name, JSON.stringify(p));
    if (image) await frame(image);
    await page.keyboard.press("e");
    await time(0.02);
    if ((await sample()).acting) {
      await time(0.57);
      await frame(null, 0.05);
      await time(0.34);
      await frame(null, 0.05);
      for (let i = 0; i < 24 && (await sample()).acting; i++) await time(0.1);
      assert.ok(!(await sample()).acting, "unfinished action " + name);
    }
    return sample();
  }
  async function door(id) {
    const p = await sample();
    assert.equal(p.id, "house");
    const at = { x: id === "cellar" ? 0.584 : 0.855, y: 0.088, z: 2.226 };
    await face(at);
    assert.ok(await read(() => thief.adventures.hint().startsWith("E")), "no handbill within reach");
    await page.keyboard.press("e");
    assert.equal((await sample()).id, id);
    await time(1.05);
    return sample();
  }
  return { sample, time, frame, locked, rise, aim, face, go, use, door, read };
}

module.exports = { controls };
